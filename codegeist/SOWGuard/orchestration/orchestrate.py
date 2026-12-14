"""Sequential Codex CLI dispatcher for the SOWGuard phase index. Local macOS/Linux."""
import argparse
import csv
import datetime as dt
import fcntl
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import tomllib
import uuid

ROOT = Path(__file__).resolve().parents[3]
INDEX = ROOT / "AGENTS.md"
BASE = ROOT / "codegeist/SOWGuard"
MODELS = {"Sol":"gpt-6.2-sol", "Astra":"gpt-6.3-astra"}
ROW = re.compile(r"^- \[([ x])\] (\d\d) \[.+?\]\(([^)]+)\) · (Sol|Astra) · `(sg_\w+)`$", re.M)
BLOCK = "SOWGUARD_PHASE_WORKER"

def require(ok, message):
    if not ok:
        raise ValueError(message)

def field(sheet, key):
    found = re.findall(rf"^{key}:[ \t]*(.*)$", sheet, re.M)
    require(len(found)==1, f"Expected one {key} line in phase sheet")
    return found[0].strip()

def phases():
    text = INDEX.read_text()
    section = text.split("<!-- phase-index -->")[-1].split("<!-- /phase-index -->")[0]
    rows = ROW.findall(section)
    require([r[1] for r in rows]==[f"{i:02}" for i in range(1,14)], "Phase index missing or out of order")
    pending = False
    for mark, number, file, tier, role in rows:
        sheet = ROOT / file
        require(sheet.parent==BASE/"phases" and role=="sg_"+sheet.stem.replace("-","_") and sheet.name.startswith(number+"-"), "Role and sheet differ")
        agent = tomllib.loads((ROOT/".codex/agents"/(role+".toml")).read_text())
        require(agent["name"]==role and agent["model"]==MODELS[tier] and agent["model_reasoning_effort"]=="medium", f"Model or role mismatch for {role}")
        require(file in agent["developer_instructions"] and agent["description"], f"Incomplete instructions for {role}")
        body = sheet.read_text()
        require(f'`{role}`' in body and f'`{MODELS[tier]}`' in body, f"Incorrect worker in {file}")
        require(field(body,"State") in ("pending","blocked","complete"), f"Invalid state in {file}")
        if mark=="x":
            require(not pending, "Checked phase follows an unfinished phase")
            verify(body,number)
        else:
            pending=True
        yield mark,number,sheet,agent

def verify(body,number):
    checks = re.findall(r"^- \[([ x])\] (.+)$",body,re.M)
    require(sum(task.startswith(number+".") for _,task in checks)>=4 and all(flag=="x" for flag,_ in checks), "Unfinished sub-phase or review checkbox")
    require(field(body,"State")=="complete","Phase did not report complete")
    for key in ("Evidence","Next","Attention"):
        value=field(body,key).lower()
        require(value not in ("","pending","tbd","todo","..."), "Missing "+key)
    require(field(body,"Evidence").lower() not in ("none","n/a"),"Missing evidence")
    if int(number)>=10:
        with (BASE/"evaluation.csv").open(newline="") as stream:
            rows=list(csv.DictReader(stream))
        require([r["ID"] for r in rows]==[f"SG{i:02}" for i in range(1,43)],"Missing or reordered acceptance rows")
        for i,row in enumerate(rows,1):
            if i==37 and number!="13":
                continue
            allowed={"pass"} if i<=37 else {"pass","omitted"}
            require(row["Pass or fail"].strip().lower() in allowed and row["Actual"].strip() and row["Evidence"].strip(), "Unverified release case "+row["ID"])

def command(agent):
    return ["codex","exec","--ephemeral","--skip-git-repo-check","--cd",str(ROOT),
            "--sandbox","workspace-write","--model",agent["model"],"-c",'model_reasoning_effort="medium"',
            "-c","agents.enabled=false","--color","never","-"]

def update(index):
    temp=INDEX.with_suffix(".md.tmp")
    with temp.open("x") as out:
        out.write(index)
    os.replace(temp,INDEX)

def log(number,runid,status,detail="",done=False):
    index=INDEX.read_text()
    if done:
        start=f"- [ ] {number} ["
        require(index.count(start)==1,"Index changed unexpectedly")
        index=index.replace(start,f"- [x] {number} [",1)
    stamp=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%MZ")
    line=f"- {stamp} · {number}/{runid} · {status} · {detail[:320]}"
    update(index.rstrip()+"\n"+line+"\n")
    print(line,flush=True)

def dispatch(number,sheet,agent):
    runid=uuid.uuid4().hex[:10]
    log(number,runid,"START",agent["name"]+" · "+agent["model"]+" · medium")
    prompt=agent["developer_instructions"]+f"""
You are a fresh single phase worker, attempt {runid}. Do not run the orchestrator.
Follow AGENTS.md worker rules and read {sheet.relative_to(ROOT)}. Use minimal prior handoffs.
Check each verified sub-phase and the review item in that sheet. Preserve previous evidence.
Fill its Evidence, Next and Attention lines (one line each, max 240 characters per summary).
Put detailed results above the Handoff section. For unresolved blockers write State: blocked
and leave unfinished boxes open. For verified work write State: complete last. Never mark
a skipped mandatory check complete. Record live results in evaluation.csv using Pass or Fail.
Only an excluded P1 feature may use Omitted, with a reason and evidence. No external publishing.
Exit after this phase. Your final answer should contain a brief, sanitized status only."""
    try:
        env={**os.environ,BLOCK:number}
        # Stream no worker transcript into the parent's context or persistent files.
        proc=subprocess.run(command(agent),cwd=ROOT,input=prompt,text=True,env=env,
                            stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        if proc.returncode:
            # Codex may end stderr with token usage rather than the failure.
            tail=proc.stderr.strip().splitlines()[-20:]
            errors=[line for line in tail if line.lower().startswith(("error", "failed", "fatal"))]
            if errors:
                print("CLI diagnostic (not saved):",errors[-1][:400],file=sys.stderr)
            if proc.stdout.strip():
                print("Worker summary (not saved):",proc.stdout.strip()[:600],file=sys.stderr)
            raise ValueError(f"Codex exited {proc.returncode}")
        body=sheet.read_text()
        try:
            verify(body,number)
        except ValueError:
            if proc.stdout.strip():
                print("Worker summary (not saved):", proc.stdout.strip()[:600], file=sys.stderr)
            raise
    except (ValueError,OSError,KeyboardInterrupt) as error:
        body=sheet.read_text() if sheet.exists() else ""
        note=re.search(r"^Attention:[ \t]*(.*)$",body,re.M)
        log(number,runid,"HOLD",str(error or "Interrupted")+" · "+(note[1] if note else "Check phase file"))
        raise
    log(number,runid,"DONE","Review — "+field(body,"Attention"),done=True)
    print("Handoff:",field(body,"Next")[:240],flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode",choices=("status","dry-run","next","all"),nargs="?",default="status")
    args=parser.parse_args()
    require(not os.environ.get(BLOCK), "Phase workers must not invoke the runner")
    lockname=hashlib.sha256(str(ROOT).encode()).hexdigest()[:16]
    with (Path(tempfile.gettempdir())/("sowguard-"+lockname+".lock")).open("a") as lock:
        if args.mode in ("next","all"):
            try:
                fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError:
                raise ValueError("Another dispatcher is running")
        items=list(phases())
        if args.mode in ("status","dry-run"):
            for mark,n,sheet,agent in items:
                print(f"[{mark}] {n} {agent['name']} {agent['model']} medium {field(sheet.read_text(),'State')}")
                if args.mode=="dry-run" and mark!="x":
                    import shlex
                    print("   ",shlex.join(command(agent)), "<",sheet.name,"(role prompt)")
            return
        for mark,n,sheet,agent in items:
            if mark=="x":
                continue
            dispatch(n,sheet,agent)
            if args.mode=="next":
                return
        print("All phases checked. Verify the parent review items in AGENTS.md.")

if __name__=="__main__":
    try:
        main()
    except (OSError,ValueError,KeyError,KeyboardInterrupt) as exc:
        print("Stopped:",str(exc) or "Interrupted",file=sys.stderr)
        sys.exit(1)
