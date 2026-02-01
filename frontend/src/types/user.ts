export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  description: string;
  createdAt: Date;
  updatedAt: Date;
  isProfileComplete: boolean;
}

// Project file/folder types
export interface ProjectFile {
  id: string;
  name: string;
  type: 'file';
  fileType: 'efhub' | 'arduino' | 'excel' | 'image' | 'text' | 'zip' | 'pdf' | 'other';
  content?: string;
  binaryData?: string; // Base64 encoded for images/binaries
  size: number;
  mimeType?: string;
  parentId: string | null; // null means root
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectFolder {
  id: string;
  name: string;
  type: 'folder';
  parentId: string | null;
  createdAt: Date;
}

export type ProjectItem = ProjectFile | ProjectFolder;

// Pull request types
export interface PullRequest {
  id: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  status: 'open' | 'merged' | 'closed';
  sourceBranch?: string;
  targetBranch?: string;
  changes: PullRequestChange[];
  createdAt: Date;
  updatedAt: Date;
  comments: PullRequestComment[];
}

export interface PullRequestChange {
  fileId: string;
  fileName: string;
  changeType: 'added' | 'modified' | 'deleted';
  oldContent?: string;
  newContent?: string;
}

export interface PullRequestComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: Date;
}

// Project settings
export interface ProjectSettings {
  allowPublicView: boolean;
  allowPublicEdit: boolean;
  requireApprovalForChanges: boolean;
  autoSave: boolean;
  defaultBranch: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  ownerName: string;
  visibility: 'private' | 'public';
  createdAt: Date;
  updatedAt: Date;
  collaborators: Collaborator[];
  shareLinks: ShareLink[];
  circuitData?: CircuitData | null;
  files?: ProjectItem[];
  pullRequests?: PullRequest[];
  settings?: ProjectSettings;
}

export interface CircuitData {
  components: unknown[];
  wires: unknown[];
}

export interface Collaborator {
  id: string;
  userId?: string;
  odisplayName: string;
  email: string;
  photoURL: string | null;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'rejected';
  invitedAt: Date;
  respondedAt?: Date;
}

export interface ShareLink {
  id: string;
  mode: 'view' | 'edit';
  token: string;
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface CollaborationInvite {
  id: string;
  projectId: string;
  projectName: string;
  inviterId: string;
  inviterName: string;
  inviterEmail: string;
  inviteeId: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
}
