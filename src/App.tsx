import { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Calendar, 
  CheckCircle2, 
  GraduationCap, 
  LayoutDashboard, 
  Plus, 
  Search, 
  Target,
  Trophy,
  History,
  ShieldCheck,
  CreditCard,
  MapPin,
  Table as TableIcon,
  Bell,
  AlertTriangle,
  ArrowLeft,
  LogOut,
  Settings,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Assignment, Subject, Priority, ViewMode, DashboardTab, GradeRecord } from './types.ts';
import { auth, db, googleProvider } from './firebase.ts';
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc,
  getDocFromServer,
  serverTimestamp,
  orderBy
} from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

const SUBJECT_COLORS: Record<Subject, string> = {
  'Mathematics': 'bg-vibrant-yellow',
  'Science': 'bg-vibrant-green text-white',
  'English': 'bg-vibrant-pink text-white',
  'Hindi': 'bg-vibrant-blue text-white',
  'Social Science': 'bg-vibrant-yellow',
  'Computer Science': 'bg-vibrant-blue text-white',
};

const MOCK_GRADES: GradeRecord[] = [
  { id: '1', subject: 'Mathematics', assessment: 'Unit Test 1', marksObtained: 24, maxMarks: 25, grade: 'A+' },
  { id: '2', subject: 'Science', assessment: 'Unit Test 1', marksObtained: 22, maxMarks: 25, grade: 'A' },
  { id: '3', subject: 'English', assessment: 'Semester 1', marksObtained: 78, maxMarks: 80, grade: 'A+' },
  { id: '4', subject: 'Mathematics', assessment: 'Semester 1', marksObtained: 72, maxMarks: 80, grade: 'A' },
];

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('Student');
  const [activeTab, setActiveTab] = useState<DashboardTab>('HOMEWORK');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<Subject | 'All'>('All');

  // Error Handler
  const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          await getDocFromServer(doc(db, 'test', 'connection'));
        } catch {
          // Ignore
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Firestore Sync
  useEffect(() => {
    if (!user) {
      setAssignments([]);
      return;
    }

    const q = query(
      collection(db, 'assignments'), 
      where('userId', '==', user.uid),
      orderBy('dueDate', 'asc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Assignment[];
      setAssignments(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assignments');
    });

    return () => unsubscribe();
  }, [user]);

  const stats = useMemo(() => {
    const completed = assignments.filter(a => a.completed).length;
    const pending = assignments.length - completed;
    const highPriority = assignments.filter(a => !a.completed && a.priority === 'High').length;
    return { completed, pending, highPriority };
  }, [assignments]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter(a => {
      const matchesSearch = a.title.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesSubject = selectedSubject === 'All' || a.subject === selectedSubject;
      return matchesSearch && matchesSubject;
    });
  }, [assignments, searchTerm, selectedSubject]);

  const toggleComplete = async (assignment: Assignment) => {
    try {
      const assignmentRef = doc(db, 'assignments', assignment.id);
      await updateDoc(assignmentRef, { 
        completed: !assignment.completed,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `assignments/${assignment.id}`);
    }
  };

  const deleteAssignment = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'assignments', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `assignments/${id}`);
    }
  };

  const addAssignment = async (data: Omit<Assignment, 'id' | 'completed' | 'userId'>) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'assignments'), {
        ...data,
        completed: false,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setIsAddModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'assignments');
    }
  };

  const signIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-vibrant-bg flex items-center justify-center p-8">
        <div className="w-16 h-16 border-8 border-black border-t-vibrant-yellow rounded-full animate-spin shadow-[4px_4px_0px_#000]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-vibrant-bg flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute -top-20 -left-20 w-80 h-80 bg-vibrant-pink rounded-full border-4 border-black blur-xl opacity-20" />
        <div className="vibrant-card bg-white p-8 md:p-16 max-w-lg w-full text-center flex flex-col gap-8 relative z-10">
          <div className="mx-auto w-24 h-24 bg-vibrant-yellow rounded-3xl border-4 border-black flex items-center justify-center shadow-[6px_6px_0px_#000] rotate-3">
             <GraduationCap size={48} strokeWidth={3} />
          </div>
          <div>
            <h1 className="text-5xl font-black uppercase tracking-tighter leading-none italic mb-2">Gurukul Portal</h1>
            <p className="text-lg font-bold italic opacity-60">Indian School Academic Tracker</p>
          </div>
          <button onClick={signIn} className="vibrant-btn bg-black text-white px-8 py-6 rounded-3xl text-xl flex items-center justify-center gap-4 shadow-[8px_8px_0px_#FFD93D]">
            <img src="https://www.google.com/favicon.ico" alt="G" className="w-6 h-6 bg-white p-1 rounded" />
            SIGN IN WITH GOOGLE
          </button>
          <div className="flex items-center justify-center gap-2 text-xs font-black uppercase opacity-40">
             <ShieldCheck size={16} /> SECURED BY FIREBASE
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-vibrant-bg text-vibrant-text flex flex-col font-sans">
      {/* Header */}
      <header className="border-b-4 border-black px-4 py-4 md:px-8 bg-white sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-vibrant-pink rounded-xl border-3 border-black flex items-center justify-center shadow-[4px_4px_0px_#000]">
              <span className="text-xl font-black text-white">IS</span>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tighter uppercase italic leading-none">Indian School</h1>
              <p className="text-[10px] font-black opacity-70 uppercase tracking-widest">Academic Portal 2026</p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-2 overflow-x-auto pb-2 md:pb-0">
            {[
              { id: 'HOMEWORK', icon: History, label: 'Homework' },
              { id: 'ACADEMICS', icon: Trophy, label: 'Academics' },
              { id: 'TIMETABLE', icon: TableIcon, label: 'Schedule' },
              { id: 'FEES', icon: CreditCard, label: 'Fees' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as DashboardTab)}
                className={`flex items-center gap-2 px-6 py-2 border-3 border-black rounded-xl font-black uppercase text-xs transition-all ${activeTab === tab.id ? 'bg-vibrant-yellow shadow-[4px_4px_0px_#000] -translate-y-1' : 'bg-white hover:bg-slate-50'}`}
              >
                <tab.icon size={16} strokeWidth={3} />
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <button onClick={() => setViewMode(viewMode === 'Student' ? 'Parent' : 'Student')} className="text-[10px] font-black uppercase bg-black text-white px-3 py-1 rounded">
              {viewMode} View
            </button>
            <div className="flex items-center gap-3 relative">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-black uppercase leading-tight">{user.displayName}</p>
                <span className="text-[9px] font-black opacity-50 uppercase">ID: 2644{user.uid.slice(0,4)}</span>
              </div>
              <button 
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="w-12 h-12 rounded-2xl border-3 border-black overflow-hidden bg-vibrant-yellow shadow-[4px_4px_0px_#000] hover:translate-y-0.5 hover:shadow-none transition-all active:scale-95"
              >
                <img src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} className="w-full h-full" alt="U" />
              </button>

              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute top-full right-0 mt-4 w-64 bg-white border-4 border-black p-4 shadow-[8px_8px_0px_#000] z-50 rounded-2xl"
                  >
                    <div className="flex items-center gap-3 mb-4 pb-4 border-b-2 border-black">
                      <div className="w-10 h-10 rounded-lg border-2 border-black bg-vibrant-bg flex items-center justify-center">
                        <UserIcon size={20} strokeWidth={3} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase opacity-60">Profile</p>
                        <p className="text-sm font-black uppercase leading-tight truncate w-32">{user.displayName}</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                       <button onClick={() => { setActiveTab('REPORT'); setIsProfileOpen(false); }} className="w-full flex items-center gap-3 p-2 hover:bg-vibrant-bg rounded-lg font-black uppercase text-[10px] transition-colors">
                          <GraduationCap size={16} /> My Academy
                       </button>
                       <button onClick={() => { setActiveTab('TIMETABLE'); setIsProfileOpen(false); }} className="w-full flex items-center gap-3 p-2 hover:bg-vibrant-bg rounded-lg font-black uppercase text-[10px] transition-colors">
                          <Settings size={16} /> My Schedule
                       </button>
                       <button onClick={() => signOut(auth)} className="w-full flex items-center gap-3 p-2 hover:bg-vibrant-bg rounded-lg font-black uppercase text-[10px] transition-colors border-t-2 border-black mt-2 pt-4 text-red-500">
                          <LogOut size={16} /> Sign Out
                       </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-[1600px] mx-auto w-full p-4 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        
        {/* Left Sidebar: Navigation & Attendance */}
        <aside className="md:col-span-3 flex flex-col gap-8">
          <div className="vibrant-card bg-vibrant-blue p-6 text-white overflow-hidden relative group">
            <div className="absolute -bottom-4 -right-4 opacity-10 group-hover:scale-110 transition-transform">
               <History size={120} strokeWidth={3} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-4">Live Attendance Tracker</p>
            <div className="flex items-end justify-between mb-2">
              <span className="text-5xl font-black tracking-tighter">94.5%</span>
              <div className="text-right">
                 <p className="text-[10px] font-black bg-white text-vibrant-blue px-2 py-0.5 rounded italic">STREAK: 12 DAYS</p>
              </div>
            </div>
            <div className="w-full bg-black/20 h-4 border-2 border-black/30 rounded-full overflow-hidden flex items-center mb-2">
               <motion.div 
                 initial={{ width: 0 }} animate={{ width: '94.5%' }}
                 className="h-full bg-vibrant-pink border-r-2 border-black/30" 
               />
            </div>
            <p className="text-[9px] font-black uppercase opacity-60">Term Average Above School Benchmark (85%)</p>
          </div>

          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-black uppercase tracking-tighter italic flex items-center gap-2">
              <LayoutDashboard size={18} strokeWidth={3} />
              Quick Stats
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="vibrant-card bg-vibrant-green p-4 text-white">
                <p className="text-[9px] font-black uppercase opacity-80">Pending</p>
                <p className="text-2xl font-black">{stats.pending}</p>
              </div>
              <div className="vibrant-card bg-vibrant-yellow p-4">
                <p className="text-[9px] font-black uppercase opacity-80">Completed</p>
                <p className="text-2xl font-black">{stats.completed}</p>
              </div>
            </div>
          </div>

          {activeTab === 'HOMEWORK' && (
            <div className="flex flex-col gap-4">
              <h2 className="text-sm font-black uppercase tracking-tighter italic flex items-center gap-2">
                <BookOpen size={18} strokeWidth={3} />
                Filters
              </h2>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setSelectedSubject('All')} className={`text-[10px] font-black px-3 py-1.5 border-2 border-black rounded-lg uppercase ${selectedSubject === 'All' ? 'bg-black text-white' : 'bg-white'}`}>All</button>
                {(Object.keys(SUBJECT_COLORS) as Subject[]).map(s => (
                  <button key={s} onClick={() => setSelectedSubject(s)} className={`text-[10px] font-black px-3 py-1.5 border-2 border-black rounded-lg uppercase ${selectedSubject === s ? 'bg-black text-white' : 'bg-white'}`}>{s}</button>
                ))}
              </div>
            </div>
          )}

          <div className="vibrant-card bg-white p-6 border-4 border-black relative overflow-hidden group">
             <div className="absolute -top-4 -left-4 w-12 h-12 bg-red-400 rounded-full border-2 border-black opacity-20 blur-xl" />
             <div className="flex items-center gap-2 mb-4 border-b-2 border-black pb-2">
                <ShieldCheck size={18} className="text-green-500" />
                <h4 className="font-black uppercase text-xs italic">System Status</h4>
             </div>
             <p className="text-[10px] font-bold leading-tight mb-2">Encrypted with Firebase Security Rules 2.1</p>
             <div className="flex items-center gap-2 opacity-50">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <span className="text-[9px] font-black uppercase">Database Online</span>
             </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="md:col-span-6 flex flex-col gap-8">
          <AnimatePresence mode="wait">
            {activeTab === 'HOMEWORK' && (
              <motion.section key="homework" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col gap-6">
                <div className="bg-white border-4 border-black rounded-[2rem] p-6 shadow-[8px_8px_0px_#000]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <h2 className="text-3xl font-black uppercase italic tracking-tighter decoration-vibrant-pink underline underline-offset-4 decoration-4">Homework</h2>
                    <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" size={16} />
                          <input 
                            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Find task..." className="bg-vibrant-bg border-2 border-black rounded-xl pl-9 pr-3 py-2 text-xs font-bold w-full" 
                          />
                        </div>
                        <button onClick={() => setIsAddModalOpen(true)} className="bg-vibrant-green text-white border-2 border-black p-2 rounded-xl shadow-[2px_2px_0px_#000] active:translate-y-0.5 active:shadow-none">
                           <Plus size={20} strokeWidth={3} />
                        </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    {filteredAssignments.map((a) => (
                      <div key={a.id} className={`flex items-center gap-4 p-4 border-2 border-black rounded-2xl transition-all hover:bg-slate-50 ${a.completed ? 'opacity-40' : ''}`}>
                         <button onClick={() => toggleComplete(a)} className={`w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center ${a.completed ? 'bg-black text-white' : 'bg-white'}`}>
                            {a.completed && <CheckCircle2 size={16} strokeWidth={3} />}
                         </button>
                         <div className="flex-1 min-w-0">
                            <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded border border-black mb-1 inline-block ${SUBJECT_COLORS[a.subject]}`}>{a.subject}</span>
                            <h3 className={`text-lg font-black uppercase tracking-tight truncate ${a.completed ? 'line-through' : ''}`}>{a.title}</h3>
                            <div className="flex items-center gap-2 text-[9px] font-bold opacity-60">
                               <Calendar size={12} /> {new Date(a.dueDate).toLocaleDateString()}
                               {a.priority === 'High' && <span className="text-red-500 flex items-center gap-0.5"><AlertTriangle size={10} /> URGENT</span>}
                            </div>
                         </div>
                         <button onClick={() => deleteAssignment(a.id)} className="opacity-20 hover:opacity-100 p-2"><Plus size={16} className="rotate-45" /></button>
                      </div>
                    ))}
                    {filteredAssignments.length === 0 && <p className="text-center py-10 font-black opacity-20 uppercase">No tasks found</p>}
                  </div>
                </div>
              </motion.section>
            )}

            {activeTab === 'REPORT' && (
               <motion.section key="report" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col gap-6">
                  <div className="vibrant-card bg-white p-8 border-4 border-black">
                     <div className="flex items-center gap-4 mb-8">
                        <button onClick={() => setActiveTab('ACADEMICS')} className="p-2 border-2 border-black rounded-lg hover:bg-vibrant-bg">
                           <ArrowLeft size={20} strokeWidth={3} />
                        </button>
                        <h2 className="text-3xl font-black uppercase italic tracking-tighter">Detailed Analysis</h2>
                     </div>
                     
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                        <div className="bg-black text-white p-6 rounded-2xl">
                           <p className="text-[10px] font-black uppercase opacity-60 mb-2">Current GPA</p>
                           <p className="text-6xl font-black italic tracking-tighter decoration-vibrant-pink underline decoration-4">9.2 / 10</p>
                        </div>
                        <div className="bg-vibrant-yellow p-6 rounded-2xl border-3 border-black shadow-[4px_4px_0px_#000]">
                           <p className="text-[10px] font-black uppercase opacity-60 mb-2">Class Rank</p>
                           <p className="text-6xl font-black italic tracking-tighter">04 <span className="text-2xl">of 45</span></p>
                        </div>
                     </div>

                     <div className="space-y-6">
                        <h3 className="font-black uppercase text-sm border-b-2 border-black pb-2">Subject Performance</h3>
                        {['Mathematics', 'Science', 'English', 'Social Science'].map((sub) => (
                           <div key={sub} className="flex flex-col gap-2">
                              <div className="flex justify-between items-end">
                                 <span className="font-black uppercase text-xs">{sub}</span>
                                 <span className="font-black text-xs">92%</span>
                              </div>
                              <div className="h-4 bg-vibrant-bg border-2 border-black rounded-full overflow-hidden">
                                 <motion.div 
                                    initial={{ width: 0 }} 
                                    animate={{ width: `${80 + Math.random() * 15}%` }} 
                                    className={`h-full border-r-2 border-black ${SUBJECT_COLORS[sub as Subject] || 'bg-black'}`} 
                                 />
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               </motion.section>
            )}

            {activeTab === 'ARCHIVE' && (
               <motion.section key="archive" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col gap-6">
                  <div className="vibrant-card bg-white p-8 border-4 border-black min-h-[600px]">
                     <div className="flex items-center gap-4 mb-8">
                        <button onClick={() => setActiveTab('HOMEWORK')} className="p-2 border-2 border-black rounded-lg hover:bg-vibrant-bg">
                           <ArrowLeft size={20} strokeWidth={3} />
                        </button>
                        <h2 className="text-3xl font-black uppercase italic tracking-tighter">Notice Archive</h2>
                     </div>
                     <div className="grid grid-cols-1 gap-4">
                        {[1,2,3,4,5,6].map(i => (
                           <div key={i} className="p-6 border-2 border-black rounded-2xl hover:bg-vibrant-bg transition-colors flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                 <div className="w-10 h-10 bg-vibrant-pink border-2 border-black rounded shadow-[2px_2px_0px_#000] flex items-center justify-center">
                                    <Bell size={20} strokeWidth={3} className="text-white" />
                                 </div>
                                 <div>
                                    <h4 className="font-black uppercase text-sm">ARCHIVED ANNOUNCEMENT #{100+i}</h4>
                                    <p className="text-[10px] font-bold opacity-60 uppercase">Dated: {10+i} Oct 2025</p>
                                 </div>
                              </div>
                              <button 
                                onClick={() => alert(`Showing Archive for record #${100+i}. This is a read-only historical record.`)}
                                className="text-[10px] font-black uppercase bg-black text-white px-4 py-2 rounded shadow-[2px_2px_0px_#F472B6]"
                              >
                                Read
                              </button>
                           </div>
                        ))}
                     </div>
                  </div>
               </motion.section>
            )}

            {activeTab === 'ACADEMICS' && (
              <motion.section key="academics" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col gap-6">
                 <div className="vibrant-card bg-white p-8 border-4 border-black">
                    <h2 className="text-3xl font-black uppercase italic italic tracking-tighter mb-8 border-b-4 border-black pb-4">Gradebook</h2>
                    <div className="space-y-4">
                       {MOCK_GRADES.map((grade) => (
                         <div key={grade.id} className="flex items-center justify-between p-6 border-3 border-black rounded-2xl bg-vibrant-bg shadow-[4px_4px_0px_#000]">
                            <div className="flex items-center gap-4">
                               <div className={`w-12 h-12 rounded-xl border-3 border-black flex items-center justify-center font-black text-xl ${grade.grade.startsWith('A') ? 'bg-vibrant-green text-white' : 'bg-vibrant-yellow font-white'}`}>
                                  {grade.grade}
                               </div>
                               <div>
                                  <p className="text-[10px] font-black uppercase opacity-60">{grade.assessment}</p>
                                  <h4 className="text-xl font-black uppercase tracking-tight">{grade.subject}</h4>
                               </div>
                            </div>
                            <div className="text-right">
                               <p className="text-2xl font-black tracking-tighter">{grade.marksObtained}/{grade.maxMarks}</p>
                               <div className="w-32 bg-black/10 h-2 rounded-full overflow-hidden border border-black shadow-inner">
                                  <div className="h-full bg-vibrant-blue" style={{ width: `${(grade.marksObtained/grade.maxMarks)*100}%` }} />
                               </div>
                            </div>
                         </div>
                       ))}
                    </div>
                 </div>
              </motion.section>
            )}

            {activeTab === 'TIMETABLE' && (
               <motion.section key="timetable" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                  <div className="vibrant-card bg-white p-8 border-4 border-black">
                     <h2 className="text-3xl font-black uppercase italic tracking-tighter mb-8 border-b-4 border-black pb-4">Today's Schedule</h2>
                     <div className="flex flex-col gap-4">
                        {[
                          { time: '08:00 - 09:00', sub: 'Mathematics', room: 'B-102', status: 'PAST' },
                          { time: '09:00 - 10:00', sub: 'Physics', room: 'Lab 1', status: 'ONGOING' },
                          { time: '10:00 - 10:30', sub: 'Break', room: 'Cafeteria', status: 'UPCOMING' },
                          { time: '10:30 - 11:30', sub: 'Computer Sc', room: 'IT Wing', status: 'UPCOMING' }
                        ].map((p, i) => (
                          <div key={i} className={`flex items-center gap-6 p-4 rounded-xl border-2 border-black ${p.status === 'ONGOING' ? 'bg-vibrant-yellow shadow-[4px_4px_0px_#000]' : 'bg-slate-50 opacity-60'}`}>
                             <div className="font-black text-xs min-w-[100px]">{p.time}</div>
                             <div className="flex-1">
                                <p className="text-lg font-black uppercase">{p.sub}</p>
                                <p className="text-[10px] font-bold flex items-center gap-1"><MapPin size={10} /> {p.room}</p>
                             </div>
                             {p.status === 'ONGOING' && <div className="animate-pulse bg-red-500 text-white text-[8px] font-black px-2 py-1 rounded border border-black uppercase">LIVE</div>}
                          </div>
                        ))}
                     </div>
                  </div>
               </motion.section>
            )}

            {activeTab === 'FEES' && (
               <motion.section key="fees" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                  <div className="vibrant-card bg-vibrant-pink p-8 text-white">
                     <h2 className="text-3xl font-black uppercase italic tracking-tighter mb-4">Fee Summary</h2>
                     <div className="bg-white/10 p-6 rounded-2xl border-2 border-white/20 mb-6">
                        <p className="text-[10px] font-black uppercase opacity-60">Pending Dues (Quarter 2)</p>
                        <p className="text-5xl font-black tracking-tighter italic">₹ 14,500</p>
                        <p className="text-[10px] font-black bg-white text-vibrant-pink px-2 py-1 rounded inline-block mt-4">DUE BY: 15 OCT 2026</p>
                     </div>
                     <button 
                       onClick={(e) => {
                         const btn = e.currentTarget;
                         btn.innerText = 'PROCESSING...';
                         btn.disabled = true;
                         setTimeout(() => {
                           alert('Secure Payment Gateway Redirect Simulated (Sandbox Environment)');
                           btn.innerText = 'CONTINUE TO PAYMENT';
                           btn.disabled = false;
                         }, 1500);
                       }}
                       className="w-full vibrant-btn bg-black text-white py-4 rounded-2xl font-black tracking-widest uppercase text-sm shadow-[4px_4px_0px_#F472B6] hover:shadow-none translate-y-0.5 active:translate-y-1"
                     >
                        CONTINUE TO PAYMENT
                     </button>
                  </div>
               </motion.section>
            )}
          </AnimatePresence>
        </main>

        {/* Right Sidebar: Notice Board & Alerts */}
        <aside className="md:col-span-3 flex flex-col gap-8">
          <div className="vibrant-card bg-white p-6 border-4 border-black shadow-[4px_4px_0px_#000]">
            <h4 className="font-black uppercase text-xs border-b-2 border-black pb-2 mb-4 italic flex items-center gap-2">
               <Bell size={16} /> Notice Board
            </h4>
            <div className="flex flex-col gap-4">
              {[
                { title: 'PTM Meeting', time: 'Sat, 15th July @ 10 AM', color: 'bg-red-500' },
                { title: 'Science Fair', time: 'Submit projects by Thurs', color: 'bg-vibrant-blue' },
                { title: 'Unity Day', time: 'Wear ethnic dress tomorrow', color: 'bg-vibrant-pink' }
              ].map((notice, i) => (
                <div key={i} className="flex gap-3 group cursor-pointer hover:translate-x-1 transition-transform" 
                     onClick={() => alert(`Announcement: ${notice.title}\nDetails: ${notice.time}`)}>
                  <div className={`min-w-[5px] ${notice.color} rounded border border-black shadow-[2px_2px_0px_#000]`} />
                  <div>
                    <h5 className="text-[11px] font-black uppercase leading-none mb-1 group-hover:text-vibrant-pink">{notice.title}</h5>
                    <p className="text-[9px] font-bold opacity-50">{notice.time}</p>
                  </div>
                </div>
              ))}
            </div>
            <button 
              onClick={() => setActiveTab('ARCHIVE')}
              className="w-full mt-6 text-[9px] font-black uppercase tracking-tighter border-2 border-black py-2 rounded-lg hover:bg-black hover:text-white transition-colors"
            >
               VIEW ALL ARCHIVE
            </button>
          </div>

          <div className="vibrant-card bg-vibrant-yellow p-6 border-4 border-black">
             <div className="flex items-center gap-2 mb-2">
                <Target size={20} strokeWidth={3} />
                <span className="font-black uppercase text-xs italic tracking-tighter">Academic Progress</span>
             </div>
             <p className="text-[10px] font-bold italic leading-tight mb-4">
                "You are in the top 5% of your class for Mathematics! Excellent work."
             </p>
             <button 
               onClick={() => setActiveTab('REPORT')}
               className="w-full vibrant-btn bg-black text-white py-2 rounded-lg font-black uppercase text-[10px] hover:bg-vibrant-pink transition-colors"
             >
                VIEW DETAILED REPORT
             </button>
          </div>

          <div className="vibrant-card bg-black p-6 text-white text-center">
             <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 opacity-60">Emergency Contact</p>
             <p className="text-xl font-black italic tracking-tighter group-hover:scale-110 transition-transform cursor-pointer" onClick={() => window.location.href = 'tel:+910000888777'}>+91 0000 888 777</p>
             <p className="text-[9px] font-bold opacity-40 mt-2">School Office (8 AM - 4 PM)</p>
          </div>
        </aside>
      </div>

      <footer className="mt-auto border-t-4 border-black bg-white py-12 px-6">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-black text-white rounded-lg flex items-center justify-center font-black">IS</div>
              <div className="text-left">
                 <p className="text-sm font-black uppercase">Gurukul Portal 2026</p>
                 <div className="flex items-center gap-2 text-[10px] font-black text-green-600">
                    <ShieldCheck size={12} /> SECURED BY FIREBASE
                 </div>
              </div>
           </div>
           
           <div className="flex gap-8 text-[10px] font-black uppercase tracking-widest opacity-40">
              <span onClick={() => { setActiveTab('REPORT'); window.scrollTo({top:0, behavior:'smooth'}); }} className="cursor-pointer hover:opacity-100 hover:text-vibrant-pink italic transition-colors">Faculty Portal</span>
              <span onClick={() => { setActiveTab('ACADEMICS'); window.scrollTo({top:0, behavior:'smooth'}); }} className="cursor-pointer hover:opacity-100 hover:text-vibrant-pink italic transition-colors">Resource Hub</span>
              <span onClick={() => window.open('mailto:support@gurukul.edu', '_self')} className="cursor-pointer hover:opacity-100 hover:text-vibrant-pink italic transition-colors">E-Learning Support</span>
           </div>
           
           <p className="text-[9px] font-bold opacity-30 uppercase tracking-widest">
              © 2026 INDIAN SCHOOL ACADEMY. ALL RIGHTS RESERVED.
           </p>
        </div>
      </footer>

      {/* Add Task Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAddModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="vibrant-card bg-white w-full max-w-xl relative z-10 p-8 border-4 border-black mx-auto">
              <h2 className="text-3xl font-black uppercase italic italic border-b-4 border-black pb-4 mb-6">New Mission</h2>
              <form onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                addAssignment({
                  title: fd.get('title') as string,
                  subject: fd.get('subject') as Subject,
                  priority: fd.get('priority') as Priority,
                  dueDate: fd.get('dueDate') as string,
                  notes: fd.get('notes') as string,
                });
              }} className="space-y-4">
                <div>
                   <label className="text-[10px] font-black uppercase block mb-1">Task Title</label>
                   <input required name="title" className="w-full bg-vibrant-bg border-3 border-black p-3 rounded-xl font-bold uppercase text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase block mb-1">Subject</label>
                    <select name="subject" className="w-full bg-vibrant-bg border-3 border-black p-3 rounded-xl font-black uppercase text-xs">
                      {(Object.keys(SUBJECT_COLORS) as Subject[]).map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase block mb-1">Deadline</label>
                    <input required type="date" name="dueDate" className="w-full bg-vibrant-bg border-3 border-black p-3 rounded-xl font-bold text-xs" />
                  </div>
                </div>
                <div>
                   <label className="text-[10px] font-black uppercase block mb-1">Priority</label>
                   <div className="flex gap-2">
                     {['Low', 'Medium', 'High'].map(p => (
                       <label key={p} className="flex-1">
                         <input type="radio" name="priority" value={p} defaultChecked={p === 'Medium'} className="peer sr-only" />
                         <div className="p-2 border-2 border-black rounded-lg text-center font-black text-xs cursor-pointer peer-checked:bg-vibrant-pink peer-checked:text-white transition-all">{p}</div>
                       </label>
                     ))}
                   </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-6 py-3 border-3 border-black rounded-xl font-black uppercase text-xs">Abort</button>
                  <button type="submit" className="flex-1 bg-vibrant-yellow border-3 border-black py-4 rounded-xl font-black uppercase text-sm shadow-[4px_4px_0px_#000]">Confirm Mission</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
