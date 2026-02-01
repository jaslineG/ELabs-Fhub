import { useState, useEffect, useCallback } from 'react';
import { 
  collection, 
  doc, 
  getDoc, 
  setDoc, 
  getDocs, 
  query, 
  where, 
  addDoc, 
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { UserProfile, Project, Collaborator, ShareLink, CollaborationInvite, CircuitData, ProjectItem, ProjectSettings, PullRequest, ProjectFile } from '@/types/user';
import { useAuth } from '@/contexts/AuthContext';

// Type for Firestore collaborator data
interface FirestoreCollaborator {
  id: string;
  userId?: string;
  odisplayName: string;
  email: string;
  photoURL: string | null;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'rejected';
  invitedAt: Timestamp | Date | string;
  respondedAt?: Timestamp | Date | string | null;
}

// Type for Firestore share link data
interface FirestoreShareLink {
  id: string;
  mode: 'view' | 'edit';
  token: string;
  createdAt: Timestamp | Date | string;
  expiresAt?: Timestamp | Date | string;
  isActive: boolean;
}

// Firebase collection names
const PROFILES_COLLECTION = 'user_profiles';
const PROJECTS_COLLECTION = 'projects';
const INVITES_COLLECTION = 'collaboration_invites';
const SHARED_CIRCUITS_COLLECTION = 'shared_circuits';

// Helper function to convert Firestore collaborator to local type
const convertCollaborator = (c: FirestoreCollaborator): Collaborator => ({
  id: c.id,
  userId: c.userId,
  odisplayName: c.odisplayName,
  email: c.email,
  photoURL: c.photoURL,
  role: c.role,
  status: c.status,
  invitedAt: c.invitedAt instanceof Timestamp ? c.invitedAt.toDate() : new Date(c.invitedAt as string),
  respondedAt: c.respondedAt ? (c.respondedAt instanceof Timestamp ? c.respondedAt.toDate() : new Date(c.respondedAt as string)) : undefined
});

// Helper function to convert Firestore share link to local type
const convertShareLink = (s: FirestoreShareLink): ShareLink => ({
  id: s.id,
  mode: s.mode,
  token: s.token,
  createdAt: s.createdAt instanceof Timestamp ? s.createdAt.toDate() : new Date(s.createdAt as string),
  expiresAt: s.expiresAt ? (s.expiresAt instanceof Timestamp ? s.expiresAt.toDate() : new Date(s.expiresAt as string)) : undefined,
  isActive: s.isActive
});

export function useUserProfile() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    if (!currentUser) {
      setProfile(null);
      setLoading(false);
      return;
    }
    
    try {
      console.log('Loading profile from Firebase for user:', currentUser.uid);
      const profileRef = doc(db, PROFILES_COLLECTION, currentUser.uid);
      const profileSnap = await getDoc(profileRef);
      
      if (profileSnap.exists()) {
        const data = profileSnap.data();
        console.log('Profile found in Firebase:', data.displayName);
        setProfile({
          id: currentUser.uid,
          email: data.email || currentUser.email || '',
          displayName: data.displayName || '',
          photoURL: data.photoURL || null,
          description: data.description || '',
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          isProfileComplete: data.isProfileComplete || false
        });
      } else {
        console.log('No profile in Firebase, creating default');
        // Create default incomplete profile
        setProfile({
          id: currentUser.uid,
          email: currentUser.email || '',
          displayName: currentUser.displayName || '',
          photoURL: currentUser.photoURL,
          description: '',
          createdAt: new Date(),
          updatedAt: new Date(),
          isProfileComplete: false
        });
      }
    } catch (error) {
      console.error('Error loading profile from Firebase:', error);
      // Fallback to default profile on error
      setProfile({
        id: currentUser.uid,
        email: currentUser.email || '',
        displayName: currentUser.displayName || '',
        photoURL: currentUser.photoURL,
        description: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        isProfileComplete: false
      });
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    if (!currentUser || !profile) return;
    
    const updated = {
      ...profile,
      ...updates,
      updatedAt: new Date(),
      isProfileComplete: true
    };
    
    try {
      const profileRef = doc(db, PROFILES_COLLECTION, currentUser.uid);
      await setDoc(profileRef, {
        id: currentUser.uid,
        email: updated.email,
        displayName: updated.displayName,
        photoURL: updated.photoURL,
        description: updated.description,
        createdAt: Timestamp.fromDate(updated.createdAt),
        updatedAt: Timestamp.now(),
        isProfileComplete: true
      });
      setProfile(updated);
      console.log('Profile saved to Firebase:', updated.displayName);
    } catch (error) {
      console.error('Error saving profile to Firebase:', error);
      throw error;
    }
  }, [currentUser, profile]);

  const getProfileByName = useCallback(async (displayName: string): Promise<UserProfile | null> => {
    try {
      const profilesRef = collection(db, PROFILES_COLLECTION);
      const q = query(profilesRef, where('isProfileComplete', '==', true));
      const snapshot = await getDocs(q);
      
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        if (data.displayName?.toLowerCase() === displayName.toLowerCase()) {
          return {
            id: docSnap.id,
            email: data.email || '',
            displayName: data.displayName || '',
            photoURL: data.photoURL || null,
            description: data.description || '',
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            isProfileComplete: data.isProfileComplete || false
          };
        }
      }
      return null;
    } catch (error) {
      console.error('Error searching for profile:', error);
      return null;
    }
  }, []);

  // Get all registered users (for user search/autocomplete)
  const getAllUsers = useCallback(async (): Promise<UserProfile[]> => {
    try {
      const profilesRef = collection(db, PROFILES_COLLECTION);
      const q = query(profilesRef, where('isProfileComplete', '==', true));
      const snapshot = await getDocs(q);
      
      return snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          email: data.email || '',
          displayName: data.displayName || '',
          photoURL: data.photoURL || null,
          description: data.description || '',
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          isProfileComplete: data.isProfileComplete || false
        };
      });
    } catch (error) {
      console.error('Error fetching all users:', error);
      return [];
    }
  }, []);

  return {
    profile,
    loading,
    updateProfile,
    getProfileByName,
    getAllUsers,
    isProfileComplete: profile?.isProfileComplete ?? false
  };
}

export function useProjects() {
  const { currentUser } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!currentUser) {
      setProjects([]);
      return;
    }
    
    setLoading(true);
    try {
      console.log('Loading projects from Firebase for user:', currentUser.uid);
      const projectsRef = collection(db, PROJECTS_COLLECTION);
      const ownerQuery = query(projectsRef, where('ownerId', '==', currentUser.uid));
      const ownerSnapshot = await getDocs(ownerQuery);
      
      const userProjects: Project[] = ownerSnapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          name: data.name || '',
          description: data.description || '',
          ownerId: data.ownerId || '',
          ownerName: data.ownerName || '',
          visibility: data.visibility || 'private',
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          collaborators: ((data.collaborators || []) as FirestoreCollaborator[]).map(convertCollaborator),
          shareLinks: ((data.shareLinks || []) as FirestoreShareLink[]).map(convertShareLink),
          circuitData: data.circuitData || null,
          files: data.files || [],
          pullRequests: data.pullRequests || [],
          settings: data.settings || undefined
        };
      });
      
      // Also get projects where user is a collaborator with accepted status
      const allProjectsSnapshot = await getDocs(collection(db, PROJECTS_COLLECTION));
      allProjectsSnapshot.docs.forEach(docSnap => {
        const data = docSnap.data();
        if (data.ownerId !== currentUser.uid) {
          const collaborators = (data.collaborators || []) as FirestoreCollaborator[];
          const isCollaborator = collaborators.some(
            (c) => c.userId === currentUser.uid && c.status === 'accepted'
          );
          if (isCollaborator) {
            userProjects.push({
              id: docSnap.id,
              name: data.name || '',
              description: data.description || '',
              ownerId: data.ownerId || '',
              ownerName: data.ownerName || '',
              visibility: data.visibility || 'private',
              createdAt: data.createdAt?.toDate() || new Date(),
              updatedAt: data.updatedAt?.toDate() || new Date(),
              collaborators: ((data.collaborators || []) as FirestoreCollaborator[]).map(convertCollaborator),
              shareLinks: ((data.shareLinks || []) as FirestoreShareLink[]).map(convertShareLink),
              circuitData: data.circuitData || null,
              files: data.files || [],
              pullRequests: data.pullRequests || [],
              settings: data.settings || undefined
            });
          }
        }
      });
      
      // Sort by updated date
      userProjects.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      setProjects(userProjects);
      console.log('Projects loaded from Firebase:', userProjects.length);
    } catch (error) {
      console.error('Error loading projects from Firebase:', error);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const createProject = useCallback(async (name: string, visibility: 'private' | 'public' = 'private', description: string = ''): Promise<Project | null> => {
    if (!currentUser) {
      console.error('Not authenticated');
      return null;
    }
    
    try {
      const projectData = {
        name,
        description,
        ownerId: currentUser.uid,
        ownerName: currentUser.displayName || currentUser.email || 'Unknown',
        visibility,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        collaborators: [],
        shareLinks: [],
        circuitData: null,
        files: [],
        pullRequests: [],
        settings: {
          allowPublicView: false,
          allowPublicEdit: false,
          requireApprovalForChanges: false,
          autoSave: true,
          defaultBranch: 'main'
        }
      };
      
      const docRef = await addDoc(collection(db, PROJECTS_COLLECTION), projectData);
      console.log('Project created in Firebase:', docRef.id);
      
      const newProject: Project = {
        id: docRef.id,
        name,
        description,
        ownerId: currentUser.uid,
        ownerName: currentUser.displayName || currentUser.email || 'Unknown',
        visibility,
        createdAt: new Date(),
        updatedAt: new Date(),
        collaborators: [],
        shareLinks: [],
        files: [],
        pullRequests: [],
        settings: {
          allowPublicView: false,
          allowPublicEdit: false,
          requireApprovalForChanges: false,
          autoSave: true,
          defaultBranch: 'main'
        }
      };
      
      setProjects(prev => [newProject, ...prev]);
      setCurrentProject(newProject);
      return newProject;
    } catch (error) {
      console.error('Error creating project in Firebase:', error);
      return null;
    }
  }, [currentUser]);

  const updateProject = useCallback(async (projectId: string, updates: Partial<Project>) => {
    if (!currentUser) return;
    
    try {
      const projectRef = doc(db, PROJECTS_COLLECTION, projectId);
      
      // Prepare data for Firebase (convert dates to Timestamps)
      const updateData: Record<string, unknown> = {
        updatedAt: Timestamp.now()
      };
      
      // Copy simple fields
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.visibility !== undefined) updateData.visibility = updates.visibility;
      if (updates.circuitData !== undefined) updateData.circuitData = updates.circuitData;
      
      // Handle files - check size limit (50KB max for binary data in Firestore)
      if (updates.files !== undefined) {
        const MAX_FILE_SIZE = 50000; // 50KB limit
        const oversizedFiles: string[] = [];
        
        const filesForFirestore = updates.files.map(item => {
          // Only process files, not folders
          if (item.type === 'file') {
            const file = item as ProjectFile;
            // Check if binary data exceeds the limit
            if (file.binaryData && file.binaryData.length > MAX_FILE_SIZE) {
              oversizedFiles.push(`${file.name} (${Math.round(file.binaryData.length / 1024)}KB)`);
              // Return file without binary data and mark as exceeds limit
              return {
                ...file,
                binaryData: undefined,
                exceedsLimit: true,
                originalSize: file.binaryData.length
              };
            }
          }
          return item;
        });
        
        // Log warning for oversized files
        if (oversizedFiles.length > 0) {
          console.warn(`Files exceeding 50KB limit (binary data removed): ${oversizedFiles.join(', ')}`);
        }
        
        updateData.files = JSON.parse(JSON.stringify(filesForFirestore));
      }
      
      if (updates.settings !== undefined) updateData.settings = updates.settings;
      if (updates.pullRequests !== undefined) updateData.pullRequests = JSON.parse(JSON.stringify(updates.pullRequests));
      
      // Handle collaborators array
      if (updates.collaborators) {
        updateData.collaborators = updates.collaborators.map(c => ({
          id: c.id,
          userId: c.userId,
          odisplayName: c.odisplayName,
          email: c.email,
          photoURL: c.photoURL,
          role: c.role,
          status: c.status,
          invitedAt: Timestamp.fromDate(c.invitedAt),
          respondedAt: c.respondedAt ? Timestamp.fromDate(c.respondedAt) : null
        }));
      }
      
      // Handle shareLinks array
      if (updates.shareLinks) {
        updateData.shareLinks = updates.shareLinks.map(s => ({
          id: s.id,
          mode: s.mode,
          token: s.token,
          isActive: s.isActive,
          createdAt: Timestamp.fromDate(s.createdAt),
          expiresAt: s.expiresAt ? Timestamp.fromDate(s.expiresAt) : null
        }));
      }
      
      await updateDoc(projectRef, updateData);
      console.log('Project updated in Firebase:', projectId);
      
      // Update local state
      setProjects(prev => prev.map(p => 
        p.id === projectId ? { ...p, ...updates, updatedAt: new Date() } : p
      ));
      
      if (currentProject?.id === projectId) {
        setCurrentProject({ ...currentProject, ...updates, updatedAt: new Date() });
      }
    } catch (error) {
      console.error('Error updating project in Firebase:', error);
    }
  }, [currentUser, currentProject]);

  const generateShareLink = useCallback(async (projectId: string, mode: 'view' | 'edit'): Promise<ShareLink | null> => {
    const shareLink: ShareLink = {
      id: `link_${Date.now()}`,
      mode,
      token: btoa(`${projectId}_${mode}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`),
      createdAt: new Date(),
      isActive: true
    };
    
    const project = projects.find(p => p.id === projectId);
    if (project) {
      await updateProject(projectId, {
        shareLinks: [...project.shareLinks, shareLink]
      });
      return shareLink;
    }
    
    return null;
  }, [projects, updateProject]);

  const addCollaborator = useCallback(async (projectId: string, collaborator: Omit<Collaborator, 'invitedAt'>) => {
    const project = projects.find(p => p.id === projectId);
    if (project) {
      const newCollaborator: Collaborator = {
        ...collaborator,
        invitedAt: new Date()
      };
      await updateProject(projectId, {
        collaborators: [...project.collaborators, newCollaborator]
      });
    }
  }, [projects, updateProject]);

  const updateCollaboratorStatus = useCallback(async (projectId: string, odisplayName: string, status: 'accepted' | 'rejected') => {
    const project = projects.find(p => p.id === projectId);
    if (project) {
      await updateProject(projectId, {
        collaborators: project.collaborators.map(c =>
          c.odisplayName === odisplayName ? { ...c, status, respondedAt: new Date() } : c
        )
      });
    }
  }, [projects, updateProject]);

  // Save circuit data to project
  const saveProjectCircuit = useCallback(async (projectId: string, circuitData: CircuitData) => {
    if (!currentUser) return;
    
    try {
      const projectRef = doc(db, PROJECTS_COLLECTION, projectId);
      await updateDoc(projectRef, {
        circuitData: JSON.parse(JSON.stringify(circuitData)),
        updatedAt: Timestamp.now()
      });
      console.log('Circuit data saved to project:', projectId);
    } catch (error) {
      console.error('Error saving circuit data:', error);
    }
  }, [currentUser]);

  // Get project by ID
  const getProjectById = useCallback(async (projectId: string): Promise<Project | null> => {
    try {
      const projectRef = doc(db, PROJECTS_COLLECTION, projectId);
      const projectSnap = await getDoc(projectRef);
      
      if (projectSnap.exists()) {
        const data = projectSnap.data();
        return {
          id: projectSnap.id,
          name: data.name || '',
          description: data.description || '',
          ownerId: data.ownerId || '',
          ownerName: data.ownerName || '',
          visibility: data.visibility || 'private',
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          collaborators: ((data.collaborators || []) as FirestoreCollaborator[]).map(convertCollaborator),
          shareLinks: ((data.shareLinks || []) as FirestoreShareLink[]).map(convertShareLink),
          circuitData: data.circuitData || null
        };
      }
      return null;
    } catch (error) {
      console.error('Error getting project:', error);
      return null;
    }
  }, []);

  return {
    projects,
    currentProject,
    loading,
    setCurrentProject,
    createProject,
    updateProject,
    generateShareLink,
    addCollaborator,
    updateCollaboratorStatus,
    saveProjectCircuit,
    getProjectById,
    refreshProjects: loadProjects
  };
}

export function useCollaborationInvites() {
  const { currentUser } = useAuth();
  const [invites, setInvites] = useState<CollaborationInvite[]>([]);
  const [loading, setLoading] = useState(false);

  const loadInvites = useCallback(async () => {
    if (!currentUser) {
      setInvites([]);
      return;
    }
    
    setLoading(true);
    try {
      const invitesRef = collection(db, INVITES_COLLECTION);
      const q = query(invitesRef, where('inviteeId', '==', currentUser.uid));
      const snapshot = await getDocs(q);
      
      const userInvites: CollaborationInvite[] = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          projectId: data.projectId || '',
          projectName: data.projectName || '',
          inviterId: data.inviterId || '',
          inviterName: data.inviterName || '',
          inviterEmail: data.inviterEmail || '',
          inviteeId: data.inviteeId || '',
          role: data.role || 'viewer',
          status: data.status || 'pending',
          createdAt: data.createdAt?.toDate() || new Date()
        };
      });
      
      // Sort by created date (newest first)
      userInvites.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setInvites(userInvites);
      console.log('Invites loaded from Firebase:', userInvites.length);
    } catch (error) {
      console.error('Error loading invites from Firebase:', error);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const sendInvite = useCallback(async (invite: Omit<CollaborationInvite, 'id' | 'createdAt'>): Promise<CollaborationInvite | null> => {
    try {
      const inviteData = {
        ...invite,
        createdAt: Timestamp.now()
      };
      
      const docRef = await addDoc(collection(db, INVITES_COLLECTION), inviteData);
      console.log('Invite sent via Firebase:', docRef.id);
      
      return {
        ...invite,
        id: docRef.id,
        createdAt: new Date()
      };
    } catch (error) {
      console.error('Error sending invite via Firebase:', error);
      return null;
    }
  }, []);

  const respondToInvite = useCallback(async (inviteId: string, response: 'accepted' | 'rejected') => {
    if (!currentUser) return;
    
    try {
      const inviteRef = doc(db, INVITES_COLLECTION, inviteId);
      await updateDoc(inviteRef, { status: response });
      console.log('Invite response saved:', inviteId, response);
      
      // Update local state
      setInvites(prev => prev.map(i =>
        i.id === inviteId ? { ...i, status: response } : i
      ));
    } catch (error) {
      console.error('Error responding to invite:', error);
    }
  }, [currentUser]);

  const pendingInvites = invites.filter(i => i.status === 'pending');

  return {
    invites,
    pendingInvites,
    loading,
    sendInvite,
    respondToInvite,
    refreshInvites: loadInvites
  };
}

// Type for shared circuit data
interface SharedCircuitData {
  components: unknown[];
  wires: unknown[];
}

interface SharedProjectInfo {
  projectId: string;
  projectName: string;
  savedAt?: string;
}

// Helper function to store shared circuit data in Firebase
export async function storeSharedCircuit(token: string, circuitData: SharedCircuitData, projectInfo: SharedProjectInfo) {
  try {
    const sharedRef = doc(db, SHARED_CIRCUITS_COLLECTION, token);
    await setDoc(sharedRef, {
      circuitData: JSON.parse(JSON.stringify(circuitData)),
      projectInfo,
      createdAt: Timestamp.now()
    });
    console.log('Shared circuit stored in Firebase:', token);
    return true;
  } catch (error) {
    console.error('Error storing shared circuit:', error);
    return false;
  }
}

// Helper function to get shared circuit data from Firebase
export async function getSharedCircuit(token: string): Promise<{ circuitData: SharedCircuitData; projectInfo: SharedProjectInfo; createdAt: Date } | null> {
  try {
    const sharedRef = doc(db, SHARED_CIRCUITS_COLLECTION, token);
    const sharedSnap = await getDoc(sharedRef);
    
    if (sharedSnap.exists()) {
      const data = sharedSnap.data();
      return {
        circuitData: data.circuitData as SharedCircuitData,
        projectInfo: data.projectInfo as SharedProjectInfo,
        createdAt: data.createdAt?.toDate() || new Date()
      };
    }
    return null;
  } catch (error) {
    console.error('Error getting shared circuit:', error);
    return null;
  }
}
