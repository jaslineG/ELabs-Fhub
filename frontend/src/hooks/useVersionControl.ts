import { useState, useEffect, useCallback } from "react";
import { 
  collection, 
  addDoc, 
  getDocs, 
  deleteDoc,
  doc,
  query, 
  where,
  Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { CircuitComponent, Wire } from "@/types/circuit";

export interface SavedVersion {
  id: string;
  name: string;
  description: string;
  components: CircuitComponent[];
  wires: Wire[];
  arduinoCode: string;
  createdAt: Date;
  userId: string;
}

export function useVersionControl() {
  const [versions, setVersions] = useState<SavedVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const { currentUser } = useAuth();

  const fetchVersions = useCallback(async () => {
    if (!currentUser) {
      console.log("No user logged in, skipping fetch");
      return;
    }

    console.log("Fetching versions for user:", currentUser.uid);
    setLoading(true);
    try {
      const versionsRef = collection(db, "circuit_versions");
      // Simple query without orderBy to avoid index requirement
      const q = query(
        versionsRef,
        where("userId", "==", currentUser.uid)
      );
      const snapshot = await getDocs(q);
      console.log("Fetched documents:", snapshot.docs.length);
      
      const fetchedVersions: SavedVersion[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        console.log("Version data:", doc.id, data.name);
        return {
          id: doc.id,
          name: data.name,
          description: data.description,
          components: data.components || [],
          wires: data.wires || [],
          arduinoCode: data.arduinoCode || "",
          createdAt: data.createdAt?.toDate() || new Date(),
          userId: data.userId,
        };
      });
      
      // Sort in JavaScript instead of Firestore
      fetchedVersions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      setVersions(fetchedVersions);
      console.log("Versions loaded:", fetchedVersions.length);
    } catch (error: any) {
      console.error("Error fetching versions:", error);
      console.error("Error code:", error?.code);
      console.error("Error message:", error?.message);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchVersions();
  }, [fetchVersions]);

  const saveVersion = async (
    name: string,
    description: string,
    components: CircuitComponent[],
    wires: Wire[],
    arduinoCode: string
  ): Promise<string | null> => {
    if (!currentUser) {
      console.error("Save failed: No user logged in");
      return null;
    }

    console.log("Attempting to save version:", { name, description, componentsCount: components.length, wiresCount: wires.length });
    
    try {
      const versionsRef = collection(db, "circuit_versions");
      const versionData = {
        name,
        description,
        components: JSON.parse(JSON.stringify(components)),
        wires: JSON.parse(JSON.stringify(wires)),
        arduinoCode,
        createdAt: Timestamp.now(),
        userId: currentUser.uid,
      };
      
      console.log("Saving to Firestore...", versionData);
      const docRef = await addDoc(versionsRef, versionData);
      console.log("Save successful! Document ID:", docRef.id);
      
      await fetchVersions();
      return docRef.id;
    } catch (error: any) {
      console.error("Error saving version:", error);
      console.error("Error code:", error?.code);
      console.error("Error message:", error?.message);
      return null;
    }
  };

  const deleteVersion = async (versionId: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, "circuit_versions", versionId));
      await fetchVersions();
      return true;
    } catch (error) {
      console.error("Error deleting version:", error);
      return false;
    }
  };

  return {
    versions,
    loading,
    saveVersion,
    deleteVersion,
    refreshVersions: fetchVersions,
  };
}
