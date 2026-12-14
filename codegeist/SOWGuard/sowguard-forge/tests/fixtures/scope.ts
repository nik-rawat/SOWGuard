const paragraph = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

const originalIssue = {
  id: '10001',
  key: 'DEL-18',
  fields: {
    project: { id: '10000', key: 'DEL' },
    summary: 'Export customer records',
    timetracking: { originalEstimate: '8h', originalEstimateSeconds: 28800 },
    description: {
      type: 'doc',
      version: 1,
      content: [paragraph('Provide a manual CSV download.')],
    },
  },
};

export const revisedIssue = {
  ...originalIssue,
  fields: {
    ...originalIssue.fields,
    description: {
      ...originalIssue.fields.description,
      content: [
        ...originalIssue.fields.description.content,
        paragraph('Synchronize customer records to Salesforce every hour.'),
      ],
    },
  },
};

export { originalIssue };

function scopePage(version: number, exclusion: string) {
  return {
    id: '20001',
    status: 'current',
    title: 'Northwind delivery scope',
    version: { number: version },
    body: {
      storage: {
        representation: 'storage',
        value: [
          '<p>D-04 | A user may manually download customer records as a CSV file.</p>',
          `<p>E-02 | ${exclusion}</p>`,
          '<p>D-05 | The export includes customer name and account number.</p>',
        ].join(''),
      },
    },
  };
}

export const originalPage = scopePage(1, 'Automated synchronization with an external CRM is excluded.');
export const revisedPage = scopePage(2, 'Hourly outbound Salesforce synchronization is included. Bidirectional synchronization is excluded.');
