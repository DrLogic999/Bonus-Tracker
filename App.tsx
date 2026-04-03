/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  BookOpen, 
  Settings as SettingsIcon, 
  LogOut, 
  Plus, 
  Search, 
  Filter, 
  TrendingUp, 
  Users, 
  Award, 
  History,
  Bell,
  Volume2,
  Database,
  Info,
  ChevronRight,
  MoreVertical,
  Trash2,
  Archive,
  Download,
  Upload,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  X,
  Smile,
  Home,
  Zap
} from 'lucide-react';
import { AppData, AppSettings, Class, Student, BonusCategory, BonusRecord } from './types';
import { loadData, saveData, DEFAULT_SETTINGS } from './lib/storage';
import { cn } from './lib/utils';
import { format } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

// Views (I'll define them in separate files later, but for now I'll put placeholders or inline them if they are small)
// For this turn, I'll implement the main App structure and the Dashboard.

type View = 'dashboard' | 'classes' | 'class-detail' | 'settings' | 'auth';

export default function App() {
  const [data, setData] = useState<AppData>(loadData());
  const [currentView, setCurrentView] = useState<View>(data.user?.isLoggedIn ? 'dashboard' : 'auth');
  const [showSplash, setShowSplash] = useState(true);

  // Load data on mount
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(timer);
  }, []);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Persist data on change
  useEffect(() => {
    saveData(data);
    // Apply theme
    if (data.settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [data]);

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setData(prev => ({
      ...prev,
      settings: { ...prev.settings, ...newSettings }
    }));
  };

  const login = (name: string) => {
    setData(prev => ({
      ...prev,
      user: { name, isLoggedIn: true }
    }));
    setCurrentView('dashboard');
  };

  const logout = () => {
    setData(prev => ({
      ...prev,
      user: null
    }));
    setCurrentView('auth');
  };

  const addClass = (name: string, courseName: string) => {
    const newClass: Class = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      courseName,
      students: [],
      isArchived: false,
      createdAt: Date.now()
    };
    setData(prev => ({
      ...prev,
      classes: [...prev.classes, newClass]
    }));
  };

  const addStudent = (classId: string, name: string) => {
    setData(prev => ({
      ...prev,
      classes: prev.classes.map(c => {
        if (c.id === classId) {
          const newStudent: Student = {
            id: Math.random().toString(36).substr(2, 9),
            classId,
            name,
            totalBonus: 0,
            history: []
          };
          return { ...c, students: [...c.students, newStudent] };
        }
        return c;
      })
    }));
  };

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const giveBonus = (studentId: string, amount: number, category: BonusCategory) => {
    setData(prev => {
      const newClasses = prev.classes.map(c => ({
        ...c,
        students: c.students.map(s => {
          if (s.id === studentId) {
            const newTotal = Math.max(0, Math.min(s.totalBonus + amount, prev.settings.maxBonusLimit));
            const effectiveAmount = newTotal - s.totalBonus;
            
            // If the bonus doesn't actually add anything (already at max), 
            // we still record it but maybe with 0 effective amount?
            // Actually, let's record the effective amount to keep stats consistent with point gain.
            const record: BonusRecord = {
              id: Math.random().toString(36).substr(2, 9),
              studentId,
              classId: c.id,
              amount: effectiveAmount, // Store effective amount
              category,
              timestamp: Date.now(),
              isRemoved: false
            };
            
            // Sound effect
            if (prev.settings.soundEnabled && newTotal === prev.settings.maxBonusLimit && s.totalBonus < prev.settings.maxBonusLimit) {
              console.log(`Playing ${prev.settings.soundType} sound!`);
            }

            return {
              ...s,
              totalBonus: newTotal,
              history: [record, ...s.history]
            };
          }
          return s;
        })
      }));
      return { ...prev, classes: newClasses };
    });
  };

  const removeLastBonus = (studentId: string) => {
    setData(prev => {
      let removedAmount = 0;
      const newClasses = prev.classes.map(c => ({
        ...c,
        students: c.students.map(s => {
          if (s.id === studentId) {
            const lastActiveBonusIndex = s.history.findIndex(h => !h.isRemoved);
            if (lastActiveBonusIndex === -1) return s;
            
            const lastActiveBonus = s.history[lastActiveBonusIndex];
            removedAmount = lastActiveBonus.amount;
            
            const newHistory = [...s.history];
            newHistory[lastActiveBonusIndex] = { ...lastActiveBonus, isRemoved: true };
            
            const newTotal = Math.max(0, s.totalBonus - removedAmount);
            return {
              ...s,
              totalBonus: newTotal,
              history: newHistory
            };
          }
          return s;
        })
      }));
      
      if (removedAmount > 0) {
        setToast({ message: 'Last bonus removed', type: 'info' });
      }
      
      return { ...prev, classes: newClasses };
    });
  };

  const deleteBonus = (studentId: string, bonusId: string) => {
    setData(prev => {
      const newClasses = prev.classes.map(c => ({
        ...c,
        students: c.students.map(s => {
          if (s.id === studentId) {
            const bonusToDelete = s.history.find(h => h.id === bonusId);
            if (!bonusToDelete || bonusToDelete.isRemoved) return s;
            
            const newTotal = Math.max(0, s.totalBonus - bonusToDelete.amount);
            return {
              ...s,
              totalBonus: newTotal,
              history: s.history.map(h => h.id === bonusId ? { ...h, isRemoved: true } : h)
            };
          }
          return s;
        })
      }));
      return { ...prev, classes: newClasses };
    });
  };

  const deleteClass = (id: string) => {
    setData(prev => ({
      ...prev,
      classes: prev.classes.filter(c => c.id !== id)
    }));
    if (selectedClassId === id) setSelectedClassId(null);
  };

  const archiveClass = (id: string) => {
    setData(prev => ({
      ...prev,
      classes: prev.classes.map(c => c.id === id ? { ...c, isArchived: !c.isArchived } : c)
    }));
  };

  const resetData = () => {
    if (confirm('Are you sure you want to reset all data? This cannot be undone.')) {
      setData({
        classes: [],
        settings: DEFAULT_SETTINGS,
        user: data.user
      });
    }
  };

  // Stats for dashboard
  const stats = useMemo(() => {
    const activeClasses = data.classes.filter(c => !c.isArchived);
    const allStudents = activeClasses.flatMap(c => c.students);
    const totalBonuses = allStudents.reduce((sum, s) => sum + s.totalBonus, 0);
    const topStudents = [...allStudents].sort((a, b) => b.totalBonus - a.totalBonus).slice(0, 3);
    const zeroBonusStudents = allStudents.filter(s => s.totalBonus === 0);
    const classAverages = activeClasses.map(c => ({
      name: c.name,
      avg: c.students.length > 0 ? c.students.reduce((sum, s) => sum + s.totalBonus, 0) / c.students.length : 0
    }));
    
    const today = new Date().setHours(0, 0, 0, 0);
    const activeHistoryToday = allStudents
      .flatMap(s => s.history)
      .filter(h => h.timestamp >= today && !h.isRemoved);
    
    // Use effective amount if we want it to match totalBonus changes perfectly, 
    // but here we'll stick to the recorded amount and ensure it's capped correctly in giveBonus.
    const bonusesToday = activeHistoryToday.reduce((sum, h) => sum + h.amount, 0);
    
    const categoryBreakdownToday = activeHistoryToday.reduce((acc, h) => {
      acc[h.category] = (acc[h.category] || 0) + h.amount;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalBonuses,
      topStudents,
      zeroBonusStudents,
      classAverages,
      bonusesToday,
      categoryBreakdownToday,
      studentCount: allStudents.length,
      classCount: activeClasses.length
    };
  }, [data.classes]);

  if (showSplash) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary overflow-hidden">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="flex flex-col items-center"
        >
          <motion.div
            animate={{ 
              rotate: [0, 10, -10, 0],
              scale: [1, 1.1, 1]
            }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center shadow-2xl mb-6"
          >
            <Award className="text-primary w-14 h-14" />
          </motion.div>
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-4xl font-black text-white tracking-tighter"
          >
            BonusTracker
          </motion.h1>
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: 120 }}
            transition={{ delay: 0.6, duration: 1 }}
            className="h-1 bg-white/30 rounded-full mt-4 overflow-hidden"
          >
            <motion.div 
              animate={{ x: [-120, 120] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              className="w-1/2 h-full bg-white"
            />
          </motion.div>
        </motion.div>
      </div>
    );
  }

  if (currentView === 'auth') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-3xl" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-10 border border-slate-200 dark:border-slate-800 relative z-10"
        >
          <div className="flex flex-col items-center mb-10">
            <motion.div 
              whileHover={{ scale: 1.05, rotate: 5 }}
              className="w-20 h-20 bg-primary rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-primary/30"
            >
              <Award className="text-white w-12 h-12" />
            </motion.div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">Welcome Back</h1>
            <p className="text-slate-500 dark:text-slate-400 text-center mt-3 text-lg">
              Manage your classroom rewards with ease.
            </p>
          </div>
          
          <form onSubmit={(e) => {
            e.preventDefault();
            const name = (e.target as any).name.value;
            if (name) login(name);
          }} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Teacher Identity</label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  <Users size={20} />
                </div>
                <input 
                  name="name"
                  type="text" 
                  required
                  placeholder="Enter your full name"
                  className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all text-lg"
                />
              </div>
            </div>
            <button 
              type="submit"
              className="w-full py-4 bg-primary hover:bg-primary/90 text-white font-bold rounded-2xl shadow-xl shadow-primary/20 transition-all active:scale-[0.98] text-lg flex items-center justify-center gap-2"
            >
              Enter Dashboard
              <ChevronRight size={20} />
            </button>
          </form>

          <div className="mt-10 pt-8 border-t border-slate-100 dark:border-slate-800 text-center">
            <p className="text-sm text-slate-400">
              By continuing, you agree to our terms of service.
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Mobile Top Header */}
      <header className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Award className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-lg">BonusTracker</span>
        </div>
        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold">
          {data.user?.name.charAt(0).toUpperCase()}
        </div>
      </header>

      {/* Sidebar / Navigation (Desktop) */}
      <nav className="hidden md:flex w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col sticky top-0 h-screen">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Award className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-lg">BonusTracker</span>
        </div>

        <div className="flex-1 px-4 py-2 space-y-1">
          <NavItem 
            icon={<LayoutDashboard size={20} />} 
            label="Dashboard" 
            active={currentView === 'dashboard'} 
            onClick={() => setCurrentView('dashboard')} 
          />
          <NavItem 
            icon={<BookOpen size={20} />} 
            label="Classes" 
            active={currentView === 'classes' || currentView === 'class-detail'} 
            onClick={() => setCurrentView('classes')} 
          />
          <NavItem 
            icon={<SettingsIcon size={20} />} 
            label="Settings" 
            active={currentView === 'settings'} 
            onClick={() => setCurrentView('settings')} 
          />
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 px-3 py-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold">
              {data.user?.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{data.user?.name}</p>
              <p className="text-xs text-slate-500 truncate">Teacher</p>
            </div>
          </div>
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-slate-500 hover:text-destructive hover:bg-destructive/5 rounded-lg transition-colors"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center justify-around z-40 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <MobileNavItem 
          icon={<LayoutDashboard size={24} />} 
          active={currentView === 'dashboard'} 
          onClick={() => setCurrentView('dashboard')} 
        />
        <MobileNavItem 
          icon={<BookOpen size={24} />} 
          active={currentView === 'classes' || currentView === 'class-detail'} 
          onClick={() => setCurrentView('classes')} 
        />
        <MobileNavItem 
          icon={<SettingsIcon size={24} />} 
          active={currentView === 'settings'} 
          onClick={() => setCurrentView('settings')} 
        />
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8 pb-24 md:pb-8">
        <AnimatePresence mode="wait">
          {currentView === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-6xl mx-auto space-y-8"
            >
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-bold">Welcome, {data.user?.name}</h2>
                  <p className="text-slate-500">Here's what's happening in your classes today.</p>
                </div>
                <div className="flex items-center gap-3">
                </div>
              </header>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Bonuses" value={stats.totalBonuses} icon={<Award className="text-blue-500" />} />
                <StatCard label="Active Classes" value={stats.classCount} icon={<BookOpen className="text-purple-500" />} />
                <StatCard label="Total Students" value={stats.studentCount} icon={<Users className="text-orange-500" />} />
                <StatCard label="Zero Bonus" value={stats.zeroBonusStudents.length} icon={<AlertCircle className="text-red-500" />} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Class Averages Chart */}
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <TrendingUp className="text-primary" />
                    Class Performance Comparison
                  </h3>
                  <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm h-[300px]">
                    {stats.classAverages.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.classAverages}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: '#64748b', fontSize: 12 }}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: '#64748b', fontSize: 12 }}
                          />
                          <Tooltip 
                            cursor={{ fill: '#f1f5f9' }}
                            contentStyle={{ 
                              borderRadius: '12px', 
                              border: 'none', 
                              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' 
                            }}
                          />
                          <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                            {stats.classAverages.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#2563eb' : '#8b5cf6'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-500">
                        No data to display.
                      </div>
                    )}
                  </div>
                </div>

                {/* Top Students */}
                <div className="space-y-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <Award className="text-yellow-500" />
                    Top 3 Students
                  </h3>
                  <div className="grid grid-cols-1 gap-4">
                    {stats.topStudents.length > 0 ? stats.topStudents.map((student, idx) => (
                      <div key={student.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4 shadow-sm">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg",
                          idx === 0 ? "bg-yellow-100 text-yellow-700" : 
                          idx === 1 ? "bg-slate-100 text-slate-700" : 
                          "bg-orange-100 text-orange-700"
                        )}>
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold">{student.name}</h4>
                          <p className="text-xs text-slate-500">
                            {data.classes.find(c => c.id === student.classId)?.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-primary">{student.totalBonus}</div>
                          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Points</div>
                        </div>
                      </div>
                    )) : (
                      <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                        <p className="text-slate-500">No bonuses awarded yet.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Class Averages */}
                <div className="space-y-4">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <TrendingUp className="text-primary" />
                    Class Averages
                  </h3>
                  <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                    {stats.classAverages.length > 0 ? stats.classAverages.map(avg => (
                      <div key={avg.name} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{avg.name}</span>
                          <span className="text-slate-500">{avg.avg.toFixed(1)} avg</span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary transition-all duration-500" 
                            style={{ width: `${(avg.avg / data.settings.maxBonusLimit) * 100}%` }}
                          />
                        </div>
                      </div>
                    )) : (
                      <p className="text-slate-500 text-center py-4">No classes yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {currentView === 'classes' && (
            <ClassesView 
              classes={data.classes} 
              onAddClass={addClass} 
              onSelectClass={(id) => {
                setSelectedClassId(id);
                setCurrentView('class-detail');
              }}
              onArchive={archiveClass}
              onDelete={deleteClass}
            />
          )}

          {currentView === 'class-detail' && selectedClassId && (
            <ClassDetailView 
              classData={data.classes.find(c => c.id === selectedClassId)!}
              settings={data.settings}
              onAddStudent={addStudent}
              onGiveBonus={giveBonus}
              onRemoveLastBonus={removeLastBonus}
              onDeleteBonus={deleteBonus}
              onBack={() => setCurrentView('classes')}
            />
          )}

          {/* Toast Notification */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] bg-slate-900 dark:bg-slate-800 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-700"
              >
                {toast.type === 'info' ? <History size={18} className="text-blue-400" /> : <CheckCircle2 size={18} className="text-green-400" />}
                <span className="font-medium">{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {currentView === 'settings' && (
            <SettingsView 
              settings={data.settings} 
              updateSettings={updateSettings}
              onReset={resetData}
              classes={data.classes}
              onArchive={archiveClass}
              onDelete={deleteClass}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// Helper Components
function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
        active 
          ? "bg-primary text-white shadow-lg shadow-primary/20 font-semibold" 
          : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function MobileNavItem({ icon, active, onClick }: { icon: React.ReactNode, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "p-2 rounded-xl transition-all relative",
        active 
          ? "text-primary" 
          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
      )}
    >
      {icon}
      {active && (
        <motion.div 
          layoutId="mobile-nav-indicator"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-primary rounded-full"
        />
      )}
    </button>
  );
}

function StatCard({ label, value, icon }: { label: string, value: number | string, icon: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <span className="text-slate-500 text-sm font-medium">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}

// --- CLASSES VIEW ---
function ClassesView({ classes, onAddClass, onSelectClass, onArchive, onDelete }: any) {
  const [showAdd, setShowAdd] = useState(false);
  const activeClasses = classes.filter((c: any) => !c.isArchived);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="max-w-6xl mx-auto space-y-8"
    >
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">Your Classes</h2>
          <p className="text-slate-500">Manage your courses and student groups.</p>
        </div>
        <button 
          onClick={() => setShowAdd(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all"
        >
          <Plus size={20} />
          <span>New Class</span>
        </button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {activeClasses.map((c: any) => (
          <div 
            key={c.id} 
            onClick={() => onSelectClass(c.id)}
            className="group bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all cursor-pointer relative"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                <BookOpen size={24} />
              </div>
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={(e) => { e.stopPropagation(); onArchive(c.id); }}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"
                >
                  <Archive size={18} />
                </button>
              </div>
            </div>
            <h3 className="text-xl font-bold mb-1">{c.name}</h3>
            <p className="text-slate-500 text-sm mb-4">{c.courseName}</p>
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-slate-500 text-sm">
                <Users size={16} />
                <span>{c.students.length} Students</span>
              </div>
              <ChevronRight className="text-slate-300 group-hover:text-primary transition-colors" />
            </div>
          </div>
        ))}

        {activeClasses.length === 0 && !showAdd && (
          <div className="col-span-full py-20 text-center space-y-4">
            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto">
              <BookOpen size={40} className="text-slate-300" />
            </div>
            <p className="text-slate-500">No active classes found. Create one to get started!</p>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-6 shadow-2xl"
          >
            <h3 className="text-xl font-bold mb-4">Create New Class</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              const name = (e.target as any).className.value;
              const course = (e.target as any).courseName.value;
              onAddClass(name, course);
              setShowAdd(false);
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Class Name</label>
                <input name="className" required placeholder="e.g. 10A, Morning Group" className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Course Name</label>
                <input name="courseName" required placeholder="e.g. Mathematics, English" className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors">Create</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

// --- CLASS DETAIL VIEW ---
function ClassDetailView({ classData, settings, onAddStudent, onGiveBonus, onRemoveLastBonus, onDeleteBonus, onBack }: any) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'highest' | 'lowest' | 'zero'>('all');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const classBonusesToday = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return classData.students
      .flatMap((s: any) => s.history)
      .filter((h: any) => h.timestamp >= today && !h.isRemoved)
      .reduce((sum: number, h: any) => sum + h.amount, 0);
  }, [classData.students]);

  const filteredStudents = useMemo(() => {
    let result = classData.students.filter((s: any) => s.name.toLowerCase().includes(search.toLowerCase()));
    if (filter === 'highest') result.sort((a, b) => b.totalBonus - a.totalBonus);
    if (filter === 'lowest') result.sort((a, b) => a.totalBonus - b.totalBonus);
    if (filter === 'zero') result = result.filter((s: any) => s.totalBonus === 0);
    return result;
  }, [classData.students, search, filter]);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="max-w-6xl mx-auto space-y-6"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
            <BookOpen className="rotate-180" size={24} />
          </button>
          <div>
            <h2 className="text-3xl font-bold">{classData.name}</h2>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-slate-500">{classData.courseName} • {classData.students.length} Students</p>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setShowAdd(true)}
          className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all"
        >
          <Plus size={20} />
          <span>Add Student</span>
        </button>
      </header>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students..." 
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-primary" 
          />
        </div>
      </div>

      <div className="flex gap-2">
        <FilterButton active={filter === 'all'} onClick={() => setFilter('all')}>All</FilterButton>
        <FilterButton active={filter === 'highest'} onClick={() => setFilter('highest')}>Highest</FilterButton>
        <FilterButton active={filter === 'lowest'} onClick={() => setFilter('lowest')}>Lowest</FilterButton>
        <FilterButton active={filter === 'zero'} onClick={() => setFilter('zero')}>Zero</FilterButton>
      </div>

      {/* Student List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredStudents.map((student: any) => (
          <StudentCard 
            key={student.id} 
            student={student} 
            settings={settings}
            onGiveBonus={(amount: number, category: BonusCategory) => onGiveBonus(student.id, amount, category)}
            onRemoveLastBonus={() => onRemoveLastBonus(student.id)}
            onViewHistory={() => setSelectedStudent(student)}
          />
        ))}
        {filteredStudents.length === 0 && (
          <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
            <p className="text-slate-500">No students found.</p>
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-6 shadow-2xl"
          >
            <h3 className="text-xl font-bold mb-4">Add New Student</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              const name = (e.target as any).studentName.value;
              onAddStudent(classData.id, name);
              setShowAdd(false);
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Student Name</label>
                <input name="studentName" required autoFocus placeholder="Enter full name" className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors">Add</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* History Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl p-6 shadow-2xl max-h-[80vh] flex flex-col"
          >
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-2xl font-bold">{selectedStudent.name}</h3>
                <p className="text-slate-500">Bonus History • Total: {selectedStudent.totalBonus}</p>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                <X size={24} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-4 pr-2">
              {selectedStudent.history.length > 0 ? selectedStudent.history.map((h: any) => (
                <div key={h.id} className={cn(
                  "flex items-center justify-between p-4 rounded-xl border transition-opacity",
                  h.isRemoved ? "bg-slate-50/50 dark:bg-slate-800/20 border-slate-100 dark:border-slate-800 opacity-50" : "bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800"
                )}>
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center font-bold",
                      h.isRemoved ? "bg-slate-200 text-slate-400" : "bg-primary/10 text-primary"
                    )}>
                      {h.isRemoved ? <X size={16} /> : `+${h.amount}`}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <CategoryIcon category={h.category} size={14} className={h.isRemoved ? "text-slate-300" : "text-slate-400"} />
                        <p className={cn("font-semibold capitalize", h.isRemoved && "line-through")}>{h.category}</p>
                        {h.isRemoved && <span className="text-[10px] font-bold uppercase tracking-wider text-red-500 bg-red-50 dark:bg-red-900/20 px-1.5 py-0.5 rounded">Removed</span>}
                      </div>
                      <p className="text-xs text-slate-500">{format(h.timestamp, 'MMM d, yyyy • HH:mm')}</p>
                    </div>
                  </div>
                  {!h.isRemoved && (
                    <button 
                      onClick={() => {
                        if(confirm('Remove this bonus record?')) {
                          onDeleteBonus(selectedStudent.id, h.id);
                          // Update local state for immediate feedback
                          setSelectedStudent((prev: any) => ({
                            ...prev,
                            totalBonus: Math.max(0, prev.totalBonus - h.amount),
                            history: prev.history.map((item: any) => item.id === h.id ? { ...item, isRemoved: true } : item)
                          }));
                        }
                      }}
                      className="p-2 text-slate-400 hover:text-destructive transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              )) : (
                <div className="py-10 text-center text-slate-500">No history records found.</div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

function FilterButton({ active, children, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "px-4 py-2 rounded-xl text-sm font-medium transition-all",
        active 
          ? "bg-primary text-white shadow-md shadow-primary/20" 
          : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
      )}
    >
      {children}
    </button>
  );
}

function StudentCard({ student, settings, onGiveBonus, onRemoveLastBonus, onViewHistory }: any) {
  const [workflowStep, setWorkflowStep] = useState<'idle' | 'amount' | 'category'>('idle');
  const [pendingAmount, setPendingAmount] = useState<number | null>(null);
  
  const progress = (student.totalBonus / settings.maxBonusLimit) * 100;
  const isMax = student.totalBonus >= settings.maxBonusLimit;

  const getProgressColor = () => {
    if (progress < 30) return 'bg-red-500';
    if (progress < 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const activeHistory = student.history.filter((h: any) => !h.isRemoved);
  const bonusesToday = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return student.history
      .filter((h: any) => h.timestamp >= today && !h.isRemoved)
      .reduce((sum: number, h: any) => sum + h.amount, 0);
  }, [student.history]);

  return (
    <div className={cn(
      "bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm relative overflow-hidden",
      isMax ? "border-green-500/50 ring-1 ring-green-500/20" : "border-slate-200 dark:border-slate-800"
    )}>
      <div className="flex-1 flex items-center gap-4">
        <div className="relative">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-lg">
            {student.name.charAt(0).toUpperCase()}
          </div>
          {isMax && (
            <div className="absolute -top-1 -right-1 bg-green-500 text-white rounded-full p-0.5 border-2 border-white dark:border-slate-900">
              <CheckCircle2 size={12} />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-bold truncate">{student.name}</h4>
            <button onClick={onViewHistory} className="text-slate-400 hover:text-primary transition-colors p-1">
              <History size={16} />
            </button>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className={cn("h-full transition-all duration-500", getProgressColor())} 
              />
            </div>
            <span className="text-xs font-bold text-slate-500 min-w-[3rem] text-right">
              {student.totalBonus} / {settings.maxBonusLimit}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button 
          disabled={activeHistory.length === 0}
          onClick={onRemoveLastBonus}
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90",
            activeHistory.length === 0
              ? "bg-slate-100 dark:bg-slate-800 text-slate-300 cursor-not-allowed" 
              : "bg-red-50 dark:bg-red-900/20 text-red-500 hover:bg-red-500 hover:text-white border border-red-100 dark:border-red-900/30"
          )}
          title="Remove last bonus"
        >
          <X size={20} />
        </button>
        <button 
          disabled={isMax}
          onClick={() => setWorkflowStep('amount')}
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90",
            isMax 
              ? "bg-slate-100 dark:bg-slate-800 text-slate-300 cursor-not-allowed" 
              : "bg-primary text-white shadow-lg shadow-primary/20 hover:bg-primary/90"
          )}
          title="Add bonus"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Sequential Workflow Overlay */}
      <AnimatePresence>
        {workflowStep !== 'idle' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          >
            <div className="flex items-center justify-between w-full mb-4 px-2">
              <span className="text-sm font-bold text-primary">
                {workflowStep === 'amount' ? 'Select Amount' : `Select Category for +${pendingAmount}`}
              </span>
              <button 
                onClick={() => {
                  setWorkflowStep('idle');
                  setPendingAmount(null);
                }} 
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
              >
                <X size={18} />
              </button>
            </div>

            {workflowStep === 'amount' ? (
              <div className="flex gap-3">
                {settings.bonusIncrements.map((inc: number, idx: number) => (
                  <button
                    key={`${inc}-${idx}`}
                    onClick={() => {
                      setPendingAmount(inc);
                      setWorkflowStep('category');
                    }}
                    className="w-14 h-14 rounded-2xl bg-primary/10 text-primary hover:bg-primary hover:text-white font-bold text-lg transition-all border border-primary/20 shadow-sm flex items-center justify-center"
                  >
                    +{inc}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2 max-w-xs">
                {settings.enabledCategories.map((cat: BonusCategory, idx: number) => (
                  <button
                    key={`${cat}-${idx}`}
                    onClick={() => {
                      onGiveBonus(pendingAmount!, cat);
                      setWorkflowStep('idle');
                      setPendingAmount(null);
                    }}
                    className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-primary hover:text-white rounded-xl text-xs font-bold transition-all border border-slate-200 dark:border-slate-700 hover:border-primary shadow-sm"
                  >
                    <CategoryIcon category={cat} size={14} />
                    <span className="capitalize">{cat}</span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CategoryIcon({ category, size = 16, className }: { category: BonusCategory, size?: number, className?: string }) {
  switch (category) {
    case 'quiz': return <Zap size={size} className={className} />;
    case 'participation': return <Users size={size} className={className} />;
    case 'behavior': return <Smile size={size} className={className} />;
    case 'homework': return <Home size={size} className={className} />;
    default: return <Award size={size} className={className} />;
  }
}

// --- SETTINGS VIEW ---
function SettingsView({ settings, updateSettings, onReset, classes, onArchive, onDelete }: any) {
  const [showArchived, setShowArchived] = useState(false);
  const archivedClasses = classes.filter((c: any) => c.isArchived);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="max-w-4xl mx-auto space-y-8 pb-20"
    >
      <header>
        <h2 className="text-3xl font-bold">Settings</h2>
        <p className="text-slate-500">Customize your experience and manage your data.</p>
      </header>

      {/* General */}
      <SettingsSection title="General" icon={<Sun size={20} className="text-orange-500" />}>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Dark Mode</p>
            <p className="text-xs text-slate-500">Switch between light and dark themes</p>
          </div>
          <button 
            onClick={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
            className={cn(
              "w-12 h-6 rounded-full transition-colors relative",
              settings.theme === 'dark' ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
              settings.theme === 'dark' ? "left-7" : "left-1"
            )} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Animations</p>
            <p className="text-xs text-slate-500">Enable smooth UI transitions</p>
          </div>
          <button 
            onClick={() => updateSettings({ animationsEnabled: !settings.animationsEnabled })}
            className={cn(
              "w-12 h-6 rounded-full transition-colors relative",
              settings.animationsEnabled ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
              settings.animationsEnabled ? "left-7" : "left-1"
            )} />
          </button>
        </div>
      </SettingsSection>

      {/* Bonus Settings */}
      <SettingsSection title="Bonus Settings" icon={<Award size={20} className="text-blue-500" />}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Default Maximum Bonus</label>
            <input 
              type="number" 
              value={settings.maxBonusLimit}
              onChange={(e) => updateSettings({ maxBonusLimit: parseInt(e.target.value) || 10 })}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Bonus Increments</label>
            <div className="flex gap-2">
              {settings.bonusIncrements.map((inc: number, idx: number) => (
                <input 
                  key={idx}
                  type="number" 
                  value={inc}
                  onChange={(e) => {
                    const newIncs = [...settings.bonusIncrements];
                    newIncs[idx] = parseInt(e.target.value) || 0;
                    updateSettings({ bonusIncrements: newIncs });
                  }}
                  className="w-16 px-2 py-2 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary"
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Enabled Categories</label>
            <div className="flex flex-wrap gap-2">
              {(['participation', 'homework', 'behavior', 'quiz', 'other'] as BonusCategory[]).map(cat => (
                <button
                  key={cat}
                  onClick={() => {
                    const newCats = settings.enabledCategories.includes(cat)
                      ? settings.enabledCategories.filter(c => c !== cat)
                      : [...settings.enabledCategories, cat];
                    updateSettings({ enabledCategories: newCats });
                  }}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all border",
                    settings.enabledCategories.includes(cat)
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-400"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* Notifications */}
      <SettingsSection title="Notifications" icon={<Bell size={20} className="text-purple-500" />}>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Reminders</p>
            <p className="text-xs text-slate-500">Get notified to assign bonuses</p>
          </div>
          <button 
            onClick={() => updateSettings({ notificationsEnabled: !settings.notificationsEnabled })}
            className={cn(
              "w-12 h-6 rounded-full transition-colors relative",
              settings.notificationsEnabled ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
              settings.notificationsEnabled ? "left-7" : "left-1"
            )} />
          </button>
        </div>
        {settings.notificationsEnabled && (
          <div className="pt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Reminder Time</label>
              <input 
                type="time" 
                value={settings.reminderTime}
                onChange={(e) => updateSettings({ reminderTime: e.target.value })}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Smart Reminders</p>
                <p className="text-xs text-slate-500">Only remind if no bonuses given today</p>
              </div>
              <button 
                onClick={() => updateSettings({ smartReminders: !settings.smartReminders })}
                className={cn(
                  "w-12 h-6 rounded-full transition-colors relative",
                  settings.smartReminders ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                  settings.smartReminders ? "left-7" : "left-1"
                )} />
              </button>
            </div>
          </div>
        )}
      </SettingsSection>

      {/* Sound Settings */}
      <SettingsSection title="Sound Settings" icon={<Volume2 size={20} className="text-pink-500" />}>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Sound Effects</p>
            <p className="text-xs text-slate-500">Play sound on max bonus</p>
          </div>
          <button 
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            className={cn(
              "w-12 h-6 rounded-full transition-colors relative",
              settings.soundEnabled ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
            )}
          >
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
              settings.soundEnabled ? "left-7" : "left-1"
            )} />
          </button>
        </div>
        {settings.soundEnabled && (
          <div className="pt-4">
            <label className="block text-sm font-medium mb-1">Sound Type</label>
            <select 
              value={settings.soundType}
              onChange={(e) => updateSettings({ soundType: e.target.value as any })}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="ding">Ding</option>
              <option value="bell">Bell</option>
              <option value="chime">Chime</option>
            </select>
          </div>
        )}
      </SettingsSection>

      {/* Data Management */}
      <SettingsSection title="Data Management" icon={<Database size={20} className="text-orange-500" />}>
        <div className="space-y-3">
          <button 
            onClick={() => setShowArchived(true)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Archive size={18} className="text-slate-500" />
              <span className="font-medium">View Archived Classes</span>
            </div>
            <span className="text-xs bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">{archivedClasses.length}</span>
          </button>
          <button 
            onClick={onReset}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-destructive hover:bg-destructive/5 transition-colors"
          >
            <Trash2 size={18} />
            <span className="font-medium">Reset All Data</span>
          </button>
        </div>
      </SettingsSection>

      {/* Backup & Export */}
      <SettingsSection title="Backup & Export" icon={<Download size={20} className="text-green-500" />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <Download size={18} />
            <span className="font-medium">Export CSV</span>
          </button>
          <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <Download size={18} />
            <span className="font-medium">Export PDF</span>
          </button>
          <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
            <Upload size={18} />
            <span className="font-medium">Backup Data</span>
          </button>
          <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <Download size={18} />
            <span className="font-medium">Restore Backup</span>
          </button>
        </div>
      </SettingsSection>

      {/* About */}
      <SettingsSection title="About" icon={<Info size={20} className="text-slate-500" />}>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">App Name</span>
            <span className="font-medium">BonusTracker</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Version</span>
            <span className="font-medium">1.0.0</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Developer</span>
            <span className="font-medium">Teacher's Assistant Team</span>
          </div>
          <p className="text-sm text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
            A comprehensive tool designed to help educators track and reward student participation and achievement in real-time.
          </p>
        </div>
      </SettingsSection>

      {/* Archived Classes Modal */}
      {showArchived && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Archived Classes</h3>
              <button onClick={() => setShowArchived(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                <Plus className="rotate-45" size={24} />
              </button>
            </div>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {archivedClasses.length > 0 ? archivedClasses.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.courseName}</p>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => onArchive(c.id)}
                      className="p-2 hover:bg-primary/10 text-primary rounded-lg"
                      title="Restore"
                    >
                      <TrendingUp size={18} />
                    </button>
                    <button 
                      onClick={() => { if(confirm('Delete permanently?')) onDelete(c.id); }}
                      className="p-2 hover:bg-destructive/10 text-destructive rounded-lg"
                      title="Delete"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              )) : (
                <p className="text-center py-10 text-slate-500">No archived classes.</p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

function SettingsSection({ title, icon, children }: { title: string, icon: React.ReactNode, children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 flex items-center gap-3">
        {icon}
        <h3 className="font-bold">{title}</h3>
      </div>
      <div className="p-6 space-y-6">
        {children}
      </div>
    </div>
  );
}
