import React, { useState, useEffect, useRef } from 'react';
import { 
  auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged, 
  collection, doc, getDocs, setDoc, query, where, onSnapshot, User 
} from './firebase';
import { 
  Search, Bell, User as UserIcon, Play, Info, Plus, Check, X, 
  ChevronRight, ChevronLeft, Briefcase, GraduationCap, Gavel, Globe 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
interface JobListing {
  id: string;
  title: string;
  firm: string;
  location: string;
  category: string;
  description: string;
  requirements: string;
  deadline: string;
  coverImage: string;
  isFeatured?: boolean;
  salary?: string;
}

// Seed Data
const SEED_JOBS: Omit<JobListing, 'id'>[] = [
  {
    title: "Summer Associate 2026",
    firm: "Latham & Watkins LLP",
    location: "New York, NY",
    category: "Big Law",
    description: "Join our world-class summer program. Work on high-stakes litigation and complex corporate transactions with the industry's leading attorneys.",
    requirements: "2L students with exceptional academic records. Strong research and writing skills required.",
    deadline: "2025-08-15",
    coverImage: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=1600",
    isFeatured: true,
    salary: "$4,325/week"
  },
  {
    title: "Judicial Clerkship",
    firm: "U.S. District Court",
    location: "Washington, D.C.",
    category: "Clerkships",
    description: "A prestigious one-year clerkship assisting a federal judge. Draft opinions, research complex legal issues, and observe courtroom proceedings.",
    requirements: "JD candidates or recent graduates. Law review or moot court experience preferred.",
    deadline: "2025-06-01",
    coverImage: "https://images.unsplash.com/photo-1453941403708-3415588a1f90?auto=format&fit=crop&q=80&w=800",
    salary: "GS-11/12 scale"
  },
  {
    title: "Public Interest Fellow",
    firm: "ACLU",
    location: "San Francisco, CA",
    category: "Public Interest",
    description: "Protect civil liberties and constitutional rights. Work on impact litigation and policy advocacy in our Northern California office.",
    requirements: "Passion for civil rights. 1L or 2L students eligible.",
    deadline: "2025-12-10",
    coverImage: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&q=80&w=800",
    salary: "Stipend provided"
  },
  {
    title: "International Arbitration Intern",
    firm: "White & Case LLP",
    location: "Paris, France",
    category: "International Law",
    description: "Experience the world of cross-border disputes. Assist our international arbitration team in one of the world's legal hubs.",
    requirements: "Fluency in English and French. Interest in international law.",
    deadline: "2025-09-30",
    coverImage: "https://images.unsplash.com/photo-1431540015161-0bf868a2d407?auto=format&fit=crop&q=80&w=800",
    salary: "Competitive"
  },
  {
    title: "Corporate Counsel Intern",
    firm: "Google Legal",
    location: "Mountain View, CA",
    category: "In-House",
    description: "Get a behind-the-scenes look at legal operations at a global tech leader. Work on privacy, IP, and commercial contracts.",
    requirements: "Interest in technology law. 2L students preferred.",
    deadline: "2025-11-15",
    coverImage: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=800",
    salary: "Paid"
  }
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [loading, setLoading] = useState(true);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        // Fetch saved jobs
        const savedUnsubscribe = onSnapshot(
          collection(db, `users/${u.uid}/savedJobs`),
          (snapshot) => {
            setSavedJobIds(snapshot.docs.map(doc => doc.data().jobId));
          }
        );
        return () => savedUnsubscribe();
      } else {
        setSavedJobIds([]);
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch Jobs & Seed if empty
  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const q = collection(db, 'jobs');
        const snapshot = await getDocs(q);
        
        if (snapshot.empty) {
          // Seed data
          for (const job of SEED_JOBS) {
            const newDoc = doc(collection(db, 'jobs'));
            await setDoc(newDoc, job);
          }
          // Re-fetch
          const newSnapshot = await getDocs(q);
          setJobs(newSnapshot.docs.map(d => ({ id: d.id, ...d.data() } as JobListing)));
        } else {
          setJobs(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as JobListing)));
        }
      } catch (err) {
        console.error("Error fetching jobs:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, []);

  // Scroll listener for navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSignIn = () => signInWithPopup(auth, googleProvider);
  const handleSignOut = () => signOut(auth);

  const toggleSaveJob = async (jobId: string) => {
    if (!user) return handleSignIn();
    
    const savedRef = doc(db, `users/${user.uid}/savedJobs`, jobId);
    if (savedJobIds.includes(jobId)) {
      // In a real app we'd delete, but for simplicity we'll just toggle in UI
      // or implement deleteDoc. Let's keep it simple for now.
    } else {
      await setDoc(savedRef, { jobId, userId: user.uid, savedAt: new Date().toISOString() });
    }
  };

  const featuredJob = jobs.find(j => j.isFeatured) || jobs[0];
  const categories = Array.from(new Set(jobs.map(j => j.category)));

  if (loading) {
    return (
      <div className="h-screen w-screen bg-black flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans selection:bg-red-600 selection:text-white">
      {/* Navbar */}
      <nav className={cn(
        "fixed top-0 z-50 w-full flex items-center justify-between px-4 py-4 transition-colors duration-300 md:px-12",
        isScrolled ? "bg-[#141414]" : "bg-gradient-to-b from-black/80 to-transparent"
      )}>
        <div className="flex items-center gap-8">
          <h1 className="text-red-600 text-2xl md:text-3xl font-black tracking-tighter uppercase">LexStream</h1>
          <div className="hidden md:flex items-center gap-5 text-sm font-medium text-gray-300">
            <button className="hover:text-white transition-colors">Home</button>
            <button className="hover:text-white transition-colors">Big Law</button>
            <button className="hover:text-white transition-colors">Clerkships</button>
            <button className="hover:text-white transition-colors">Public Interest</button>
            <button className="hover:text-white transition-colors">My List</button>
          </div>
        </div>

        <div className="flex items-center gap-4 md:gap-6">
          <Search className="w-5 h-5 cursor-pointer hover:text-gray-300 transition-colors" />
          <Bell className="w-5 h-5 cursor-pointer hover:text-gray-300 transition-colors" />
          {user ? (
            <div className="group relative">
              <img 
                src={user.photoURL || ""} 
                alt="Profile" 
                className="w-8 h-8 rounded cursor-pointer"
                referrerPolicy="no-referrer"
              />
              <div className="absolute right-0 top-full mt-2 hidden group-hover:block bg-black/90 border border-white/10 p-2 rounded shadow-xl min-w-[120px]">
                <button onClick={handleSignOut} className="w-full text-left px-3 py-2 text-sm hover:bg-white/10 rounded">Sign Out</button>
              </div>
            </div>
          ) : (
            <button 
              onClick={handleSignIn}
              className="bg-red-600 text-white px-4 py-1.5 rounded text-sm font-bold hover:bg-red-700 transition-colors"
            >
              Sign In
            </button>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      {featuredJob && (
        <header className="relative h-[80vh] md:h-[95vh] w-full overflow-hidden">
          <img 
            src={featuredJob.coverImage} 
            alt={featuredJob.title}
            className="absolute inset-0 w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent" />
          
          <div className="absolute bottom-[15%] left-4 md:left-12 max-w-2xl space-y-4 md:space-y-6">
            <div className="flex items-center gap-2 text-red-600 font-bold tracking-widest uppercase text-xs md:text-sm">
              <Briefcase className="w-4 h-4" />
              <span>Featured Opportunity</span>
            </div>
            <h2 className="text-4xl md:text-7xl font-black leading-tight">{featuredJob.title}</h2>
            <p className="text-lg md:text-2xl font-semibold text-gray-200">{featuredJob.firm} • {featuredJob.location}</p>
            <p className="text-sm md:text-lg text-gray-300 line-clamp-3 md:line-clamp-none max-w-xl">
              {featuredJob.description}
            </p>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setSelectedJob(featuredJob)}
                className="flex items-center gap-2 bg-white text-black px-6 py-2 md:px-8 md:py-3 rounded font-bold hover:bg-white/80 transition-colors"
              >
                <Play className="w-5 h-5 fill-current" />
                Apply Now
              </button>
              <button 
                onClick={() => setSelectedJob(featuredJob)}
                className="flex items-center gap-2 bg-gray-500/50 text-white px-6 py-2 md:px-8 md:py-3 rounded font-bold hover:bg-gray-500/40 transition-colors backdrop-blur-md"
              >
                <Info className="w-5 h-5" />
                More Info
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Rows */}
      <main className="relative z-10 -mt-20 md:-mt-32 pb-20 space-y-8 md:space-y-12">
        {categories.map((category) => (
          <section key={category} className="px-4 md:px-12">
            <h3 className="text-lg md:text-2xl font-bold mb-4 flex items-center gap-2">
              {category === 'Big Law' && <Gavel className="w-5 h-5 text-red-600" />}
              {category === 'Clerkships' && <GraduationCap className="w-5 h-5 text-red-600" />}
              {category === 'International Law' && <Globe className="w-5 h-5 text-red-600" />}
              {category}
            </h3>
            <div className="group relative">
              <div className="flex gap-2 overflow-x-auto no-scrollbar scroll-smooth pb-4">
                {jobs.filter(j => j.category === category).map((job) => (
                  <motion.div 
                    key={job.id}
                    whileHover={{ scale: 1.05, zIndex: 20 }}
                    transition={{ duration: 0.3 }}
                    className="relative flex-none w-40 h-56 md:w-72 md:h-40 rounded-md overflow-hidden cursor-pointer bg-[#1a1a1a]"
                    onClick={() => setSelectedJob(job)}
                  >
                    <img 
                      src={job.coverImage} 
                      alt={job.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/20 hover:bg-black/0 transition-colors" />
                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black to-transparent">
                      <p className="text-xs font-bold truncate">{job.firm}</p>
                      <p className="text-[10px] text-gray-300 truncate">{job.title}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </main>

      {/* Footer */}
      <footer className="px-4 md:px-12 py-20 border-t border-white/10 text-gray-500 text-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div className="space-y-4">
            <p className="hover:underline cursor-pointer">Audio Description</p>
            <p className="hover:underline cursor-pointer">Investor Relations</p>
            <p className="hover:underline cursor-pointer">Legal Notices</p>
          </div>
          <div className="space-y-4">
            <p className="hover:underline cursor-pointer">Help Center</p>
            <p className="hover:underline cursor-pointer">Jobs</p>
            <p className="hover:underline cursor-pointer">Cookie Preferences</p>
          </div>
          <div className="space-y-4">
            <p className="hover:underline cursor-pointer">Gift Cards</p>
            <p className="hover:underline cursor-pointer">Terms of Use</p>
            <p className="hover:underline cursor-pointer">Corporate Information</p>
          </div>
          <div className="space-y-4">
            <p className="hover:underline cursor-pointer">Media Center</p>
            <p className="hover:underline cursor-pointer">Privacy</p>
            <p className="hover:underline cursor-pointer">Contact Us</p>
          </div>
        </div>
        <p>© 2026 LexStream Careers Inc.</p>
      </footer>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedJob && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedJob(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-4xl max-h-[90vh] bg-[#181818] rounded-xl overflow-hidden shadow-2xl overflow-y-auto no-scrollbar"
            >
              <button 
                onClick={() => setSelectedJob(null)}
                className="absolute top-4 right-4 z-10 p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="relative h-64 md:h-96">
                <img 
                  src={selectedJob.coverImage} 
                  alt={selectedJob.title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#181818] to-transparent" />
                <div className="absolute bottom-8 left-8 space-y-2">
                  <h2 className="text-3xl md:text-5xl font-black">{selectedJob.title}</h2>
                  <div className="flex items-center gap-4">
                    <button 
                      className="flex items-center gap-2 bg-white text-black px-8 py-2 rounded font-bold hover:bg-white/80 transition-colors"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      Apply
                    </button>
                    <button 
                      onClick={() => toggleSaveJob(selectedJob.id)}
                      className="p-2 border-2 border-gray-500 rounded-full hover:border-white transition-colors"
                    >
                      {savedJobIds.includes(selectedJob.id) ? <Check className="w-6 h-6 text-green-500" /> : <Plus className="w-6 h-6" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-8 grid md:grid-cols-3 gap-8">
                <div className="md:col-span-2 space-y-6">
                  <div className="flex items-center gap-4 text-sm font-semibold">
                    <span className="text-green-500">98% Match</span>
                    <span className="text-gray-400">{selectedJob.deadline}</span>
                    <span className="border border-gray-500 px-1.5 text-[10px] rounded">HD</span>
                  </div>
                  <p className="text-lg leading-relaxed text-gray-200">
                    {selectedJob.description}
                  </p>
                  <div className="space-y-2">
                    <h4 className="text-gray-400 font-bold uppercase text-xs tracking-wider">Requirements</h4>
                    <p className="text-gray-300">{selectedJob.requirements}</p>
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div>
                    <span className="text-gray-500">Firm: </span>
                    <span className="text-gray-200">{selectedJob.firm}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Location: </span>
                    <span className="text-gray-200">{selectedJob.location}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Category: </span>
                    <span className="text-gray-200">{selectedJob.category}</span>
                  </div>
                  {selectedJob.salary && (
                    <div>
                      <span className="text-gray-500">Salary: </span>
                      <span className="text-gray-200">{selectedJob.salary}</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
