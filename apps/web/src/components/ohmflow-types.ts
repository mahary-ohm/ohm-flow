import type { Role, TicketStatus } from "@ohmflow/shared";

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  cellId: string | null;
};

export type Ticket = {
  id: string;
  reference: string;
  title: string;
  description: string;
  status: TicketStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Fixée par l'API au passage en « Résolu », conservée à la clôture. */
  resolvedAt: string | null;
  cellId: string;
  cell: { name: string; service: { name: string } };
  categoryId: string | null;
  category: { id: string; name: string } | null;
  subcategoryId: string | null;
  subcategory: { id: string; name: string } | null;
  grdId: string | null;
  energyType: "ELEC" | "GAZ" | null;
  grd: { id: string; name: string } | null;
  pdlPce: string | null;
  haulogyTicketNumber: string | null;
  contractReference: string | null;
  customerReference: string | null;
  creator: { id: string; firstName: string; lastName: string };
  assignee?: { id: string; firstName: string; lastName: string } | null;
};

export type Metrics = {
  total: number;
  open: number;
  inProgress: number;
  waiting: number;
  resolved: number;
  unassigned: number;
  activeUsers: number | null;
};

export type TicketDetail = Ticket & {
  statusHistory: {
    id: string;
    from: TicketStatus | null;
    to: TicketStatus;
    comment?: string | null;
    createdAt: string;
    actor: User;
  }[];
  comments: { id: string; content: string; createdAt: string; author: User }[];
  attachments: TicketAttachment[];
};

export type TicketAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploader: User;
};

export type CellOption = { id: string; name: string; service: { name: string } };
export type SubcategoryOption = { id: string; name: string; description?: string | null; isActive: boolean };
export type CategoryOption = { id: string; name: string; description?: string | null; subcategories: SubcategoryOption[] };
export type GrdOption = { id: string; name: string };
export type AgentOption = {
  id: string;
  firstName: string;
  lastName: string;
  role: Role;
  isActive: boolean;
  agentCells: { cellId: string }[];
};

/** Formulaire de modification d'un ticket par son créateur. */
export type TicketEditForm = {
  title: string;
  description: string;
  cellId: string;
  categoryId: string;
  subcategoryId: string;
  grdId: string;
  energyType: "" | "ELEC" | "GAZ";
  pdlPce: string;
  haulogyTicketNumber: string;
  contractReference: string;
  customerReference: string;
  version: number;
};

export type View =
  | "dashboard"
  | "tickets"
  | "new"
  | "import"
  | "agents"
  | "users"
  | "services"
  | "categories"
  | "grds"
  | "profile";
