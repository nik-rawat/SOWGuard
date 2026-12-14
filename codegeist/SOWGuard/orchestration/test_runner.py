"""Offline regression tests. Only the disposable workspace receives fake phase results."""
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3]
BASE = Path("codegeist/SOWGuard")
FAKE = '''#!/usr/bin/env python3
from pathlib import Path
import csv, os, sys
n=os.environ["SOWGUARD_PHASE_WORKER"]
args=sys.argv[1:]
assert args[args.index("--sandbox")+1]=="workspace-write"
assert args[0]=="exec" and "--ephemeral" in args and "resume" not in args
assert 'model_reasoning_effort="medium"' in args and 'agents.enabled=false' in args
model="gpt-6.3-astra" if int(n) in [1,3,4,5,7,9,10,12] else "gpt-6.2-sol"
assert args[args.index("--model")+1]==model
prompt=sys.stdin.read()
assert "sg_"+n+"_" in prompt
with open("spawns","a") as out: print(n,os.getpid(),file=out)
if os.environ.get("ERROR")==n:
    print("ERROR: phase process failed", file=sys.stderr)
    print("tokens used", file=sys.stderr)
    print("21,836", file=sys.stderr)
    sys.exit(24)
p=Path("codegeist/SOWGuard")
sheet=next((p/"phases").glob(n+"-*.md"))
if os.environ.get("HALT")==n:
    print("Phase handoff unavailable")
    sys.exit(0)
s=sheet.read_text().replace("[ ]","[x]").replace("Evidence: pending","Evidence: simulated test")
s=s.replace("Next: pending","Next: proceed").replace("Attention: pending","Attention: simulated note")
sheet.write_text(s.replace("State: pending","State: complete"))
if n in ("10","13") and not os.environ.get("NO_PROOF"):
    path=p/"evaluation.csv"
    with path.open() as source: rows=list(csv.reader(source))
    for r in rows[1:]:
        if r[0]=="SG37" and n=="10": continue
        r[-3:]=["simulated outcome","Pass","fixture"]
    with path.open("w",newline="") as out: csv.writer(out).writerows(rows)
'''

class Dispatcher(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        shutil.copytree(ROOT/".codex/agents",self.root/".codex/agents")
        for name in ("phases","orchestration"):
            shutil.copytree(ROOT/BASE/name,self.root/BASE/name)
        for f in (Path("AGENTS.md"),BASE/"evaluation.csv"):
            shutil.copy(ROOT/f,self.root/f)
        fake=self.root/"codex"
        fake.write_text(FAKE)
        fake.chmod(0o755)
        # Make the tests independent of real checklist progress.
        import re
        index=self.root/"AGENTS.md"
        index.write_text(index.read_text().replace("- [x] ","- [ ] ").split("A START without")[0])
        for file in (self.root/BASE/"phases").glob("*.md"):
            file.write_text(re.sub(r"^(Evidence|Next|Attention|State):.*",r"\1: pending",file.read_text().replace("[x]","[ ]"),flags=re.M))
        import csv
        matrix=self.root/BASE/"evaluation.csv"
        with matrix.open() as src: data=list(csv.reader(src))
        for row in data[1:]: row[-3:]=["","",""]
        with matrix.open("w",newline="") as dest: csv.writer(dest).writerows(data)

    def execute(self,mode,success=True,**env):
        env={**os.environ,**env,"PATH":str(self.root)+":"+os.environ["PATH"]}
        result=subprocess.run([str(self.root/BASE/"orchestration/run"),mode],text=True,capture_output=True,env=env)
        self.assertEqual(result.returncode==0,success,result.stderr+result.stdout)
        if env.get("HALT"):
            self.assertIn("Phase handoff unavailable", result.stderr)
        if env.get("ERROR"):
            self.assertIn("ERROR: phase process failed", result.stderr)
            self.assertNotIn("21,836", result.stderr)
        return result.stdout

    def test_preview(self):
        self.assertEqual(self.execute("dry-run").count("--ephemeral"),13)
        self.assertFalse((self.root/"spawns").exists())

    def test_fresh_retry_and_completion(self):
        self.execute("next")
        self.assertIn("HOLD",self.execute("all",False,HALT="02"))
        self.assertIn("HOLD",self.execute("next",False,ERROR="02"))
        self.execute("all")
        self.execute("all")
        ids=[line.split()[0] for line in (self.root/"spawns").read_text().splitlines()]
        self.assertEqual(ids,["01","02","02"]+[f"{i:02}" for i in range(2,14)])
        self.assertEqual(self.execute("status").count("[x]"),13)
        self.assertEqual((self.root/"AGENTS.md").read_text().count("simulated note"),13)

    def test_release_gate(self):
        self.execute("all",False,NO_PROOF="1")
        self.assertIn("[ ] 10",self.execute("status"))
        self.assertEqual(len((self.root/"spawns").read_text().splitlines()),10)

    def test_reject_nested_dispatch(self):
        self.execute("next",False,SOWGUARD_PHASE_WORKER="01")
        self.assertFalse((self.root/"spawns").exists())

if __name__=="__main__":
    unittest.main()
