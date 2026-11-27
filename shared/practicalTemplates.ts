// Schema-backed starters, not third-party integrations or populated demo records.
export const practicalTemplates = [
  { id: "delivery", blueprint: {
    name: "Client delivery", description: "Take a client brief through delivery: linked clients, projects and milestones with clear owners and deadlines.",
    objects: [
      { key: "clients", label: "Client", plural: "Clients", fields: [
        { key: "name", label: "Client name", type: "text", required: true },
        { key: "email", label: "Contact email", type: "email" },
        { key: "owner", label: "Account owner", type: "text" },
      ] },
      { key: "projects", label: "Project", plural: "Projects", fields: [
        { key: "name", label: "Project name", type: "text", required: true },
        { key: "client", label: "Client", type: "relation", target: "clients", required: true },
        { key: "status", label: "Status", type: "select", options: ["Brief", "Scheduled", "In progress", "Review", "Delivered", "On hold"] },
        { key: "budget", label: "Budget", type: "number" },
        { key: "dueDate", label: "Delivery date", type: "date" },
        { key: "owner", label: "Project owner", type: "text" },
      ] },
      { key: "milestones", label: "Milestone", plural: "Milestones", fields: [
        { key: "name", label: "Milestone", type: "text", required: true },
        { key: "project", label: "Project", type: "relation", target: "projects", required: true },
        { key: "dueDate", label: "Due date", type: "date" },
        { key: "completed", label: "Completed", type: "boolean" },
      ] },
    ],
  } },
  { id: "support", blueprint: {
    name: "Customer support", description: "Keep customer requests connected to their account, with priority, response dates and a visible resolution history.",
    objects: [
      { key: "customers", label: "Customer", plural: "Customers", fields: [
        { key: "name", label: "Customer name", type: "text", required: true },
        { key: "email", label: "Email", type: "email" },
        { key: "company", label: "Company", type: "text" },
      ] },
      { key: "tickets", label: "Ticket", plural: "Tickets", fields: [
        { key: "subject", label: "Subject", type: "text", required: true },
        { key: "customer", label: "Customer", type: "relation", target: "customers", required: true },
        { key: "status", label: "Status", type: "select", options: ["New", "Investigating", "Waiting on customer", "Resolved", "Closed"] },
        { key: "priority", label: "Priority", type: "select", options: ["Low", "Normal", "High", "Urgent"] },
        { key: "owner", label: "Assigned to", type: "text" },
        { key: "respondBy", label: "Respond by", type: "date" },
        { key: "details", label: "Request details", type: "text" },
      ] },
      { key: "updates", label: "Update", plural: "Updates", fields: [
        { key: "summary", label: "Summary", type: "text", required: true },
        { key: "ticket", label: "Ticket", type: "relation", target: "tickets", required: true },
        { key: "recordedOn", label: "Recorded on", type: "date" },
        { key: "resolution", label: "Resolution", type: "boolean" },
      ] },
    ],
  } },
];
