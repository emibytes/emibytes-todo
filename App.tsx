
import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  LayoutDashboard, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  User,
  Calendar,
  Trash2,
  Check,
  Sparkles,
  Loader2,
  Terminal,
  ChevronRight
} from 'lucide-react';
import { format, isPast } from 'date-fns';
import { useTaskStore } from './store';
import { Task, TaskStatus } from './types';
import { GoogleGenAI, Type } from "@google/genai";

// Sub-components con estética emibytes
const StatCard = ({ label, value, icon: Icon, color }: { label: string, value: number, icon: any, color: string }) => (
  <div className="glass p-5 rounded-none border-l-2 border-l-green-500 flex items-center justify-between transition-all hover:bg-neutral-900/50">
    <div className="flex items-center gap-4">
      <div className={`p-2 rounded-sm bg-neutral-900`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-500 mono">{label}</p>
        <h3 className="text-2xl font-bold mono leading-none mt-1">{value.toString().padStart(2, '0')}</h3>
      </div>
    </div>
    <div className="opacity-10">
      <Icon className="w-12 h-12" />
    </div>
  </div>
);

const TaskCard = ({ task }: { task: Task }) => {
  const { deleteTask, toggleComplete } = useTaskStore();
  const isOverdue = isPast(new Date(task.deadline)) && task.status !== 'completed';

  const getStatusStyle = (status: TaskStatus) => {
    switch (status) {
      case 'completed': return 'text-green-500 border-green-500/30 bg-green-500/5';
      case 'in-progress': return 'text-amber-500 border-amber-500/30 bg-amber-500/5';
      default: return 'text-neutral-500 border-neutral-800 bg-neutral-900/30';
    }
  };

  return (
    <div className="glass p-6 rounded-none group relative card-hover transition-all duration-300">
      <div className="flex justify-between items-start mb-6">
        <span className={`px-2 py-0.5 border text-[9px] uppercase font-bold tracking-widest mono ${getStatusStyle(task.status)}`}>
          {task.status.replace('-', ' ')}
        </span>
        <div className="flex gap-2">
          <button 
            onClick={() => toggleComplete(task.id)}
            className="p-1.5 hover:bg-green-500/10 text-neutral-500 hover:text-green-500 transition-colors"
            title="Toggle complete"
          >
            <Check className="w-4 h-4" />
          </button>
          <button 
            onClick={() => deleteTask(task.id)}
            className="p-1.5 hover:bg-red-500/10 text-neutral-500 hover:text-red-500 transition-colors"
            title="Delete task"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mb-6">
        <h4 className={`text-lg font-bold mb-2 leading-tight flex items-center gap-2 ${task.status === 'completed' ? 'line-through opacity-40' : ''}`}>
          <ChevronRight className="w-4 h-4 text-green-500" />
          {task.title}
        </h4>
        <p className="text-sm text-neutral-400 font-light leading-relaxed line-clamp-2 italic">
          {task.description || "System: No description context provided."}
        </p>
      </div>

      <div className="pt-4 border-t border-neutral-900 space-y-3">
        <div className="flex items-center justify-between text-[10px] mono">
          <span className="text-neutral-500 uppercase tracking-tighter flex items-center gap-1.5">
            <User className="w-3 h-3" /> Assignee
          </span>
          <span className="text-neutral-200 font-bold">{task.assignee}</span>
        </div>
        <div className="flex items-center justify-between text-[10px] mono">
          <span className={`uppercase tracking-tighter flex items-center gap-1.5 ${isOverdue ? 'text-red-500' : 'text-neutral-500'}`}>
            <Calendar className="w-3 h-3" /> Deadline
          </span>
          <span className={`font-bold ${isOverdue ? 'text-red-500 underline decoration-wavy' : 'text-neutral-200'}`}>
            {format(new Date(task.deadline), 'yyyy/MM/dd')}
          </span>
        </div>
      </div>
      
      {isOverdue && (
        <div className="absolute top-0 right-0 w-16 h-16 pointer-events-none overflow-hidden">
          <div className="absolute top-[12px] right-[-18px] bg-red-600 text-[8px] font-bold text-white px-6 py-0.5 rotate-45 mono uppercase">
            Overdue
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const { tasks, addTask } = useTaskStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | TaskStatus>('all');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    deadline: format(new Date(), 'yyyy-MM-dd'),
    assignee: '',
    status: 'todo' as TaskStatus
  });

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase()) || 
                           task.assignee.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filterStatus === 'all' || task.status === filterStatus;
      return matchesSearch && matchesFilter;
    }).sort((a, b) => b.createdAt - a.createdAt);
  }, [tasks, search, filterStatus]);

  const stats = {
    total: tasks.length,
    pending: tasks.filter(t => t.status !== 'completed').length,
    completed: tasks.filter(t => t.status === 'completed').length,
    overdue: tasks.filter(t => isPast(new Date(t.deadline)) && t.status !== 'completed').length
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.assignee) return;
    addTask(formData);
    setFormData({
      title: '',
      description: '',
      deadline: format(new Date(), 'yyyy-MM-dd'),
      assignee: '',
      status: 'todo'
    });
    setIsModalOpen(false);
  };

  const handleAISuggest = async () => {
    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Task management system analysis. Context: ${tasks.map(t => t.title).join(', ')}. Create one strategic task for a tech professional.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              assignee: { type: Type.STRING }
            },
            required: ["title", "description", "assignee"]
          }
        }
      });
      
      const suggested = JSON.parse(response.text);
      setFormData({
        title: suggested.title,
        description: suggested.description,
        assignee: suggested.assignee,
        deadline: format(new Date(), 'yyyy-MM-dd'),
        status: 'todo'
      });
      setIsModalOpen(true);
    } catch (error) {
      console.error("Task suggestion failed:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-green-500/30 selection:text-green-500">
      {/* Navbar Minimalista */}
      <nav className="sticky top-0 z-40 border-b border-neutral-900 bg-black/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 bg-green-500 flex items-center justify-center">
              <Terminal className="w-4 h-4 text-black" />
            </div>
            <span className="text-lg font-bold mono tracking-tighter">emibytes<span className="text-green-500 font-light mx-2">/</span>ToDo</span>
          </div>
          
          <div className="flex items-center gap-4">
             <div className="hidden md:flex items-center bg-neutral-900/50 border border-neutral-800 rounded-none px-3 py-1.5 focus-within:border-green-500/50 transition-all">
                <Search className="w-3.5 h-3.5 text-neutral-600 mr-2" />
                <input 
                  type="text" 
                  placeholder="Query tasks..."
                  className="bg-transparent border-none outline-none text-[12px] w-48 mono placeholder:text-neutral-700"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
             </div>
             <button 
              onClick={handleAISuggest}
              disabled={isGenerating}
              className="p-2 border border-neutral-800 hover:border-green-500/40 text-neutral-500 hover:text-green-500 transition-all disabled:opacity-30"
              title="AI Generation"
             >
               {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
             </button>
             <button 
              onClick={() => setIsModalOpen(true)}
              className="bg-green-500 hover:bg-green-400 text-black px-4 py-1.5 font-bold mono text-xs transition-colors flex items-center gap-2"
             >
               <Plus className="w-3 h-3" />
               New_Task
             </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Métricas del Sistema */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0 mb-16 border border-neutral-900">
          <StatCard label="Total_Stack" value={stats.total} icon={LayoutDashboard} color="text-white" />
          <StatCard label="Active_Ops" value={stats.pending} icon={Clock} color="text-amber-500" />
          <StatCard label="Deployed" value={stats.completed} icon={CheckCircle2} color="text-green-500" />
          <StatCard label="Alerts" value={stats.overdue} icon={AlertCircle} color="text-red-500" />
        </div>

        {/* Filtros de Consola */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <h2 className="text-3xl font-bold tracking-tighter mb-2">Workspace_Grid</h2>
            <p className="text-neutral-500 text-sm mono">v1.0.4 - Local Storage Engine Active</p>
          </div>
          <div className="flex items-center gap-1 bg-neutral-900/30 p-1 border border-neutral-900">
            {(['all', 'todo', 'in-progress', 'completed'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-4 py-1 mono text-[10px] uppercase font-bold transition-all ${
                  filterStatus === s ? 'bg-green-500 text-black' : 'text-neutral-500 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Grid de Tareas */}
        {filteredTasks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredTasks.map(task => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-40 glass rounded-none border-neutral-900 border-dashed border">
            <div className="p-6 bg-neutral-950 border border-neutral-900 mb-6">
              <Terminal className="w-10 h-10 text-neutral-800" />
            </div>
            <h3 className="text-xl font-bold mono mb-2 uppercase tracking-widest text-neutral-700">Empty_Buffer</h3>
            <p className="text-neutral-600 text-[12px] mono max-w-xs text-center">
              No task objects found in the current query. Initialize new task to proceed.
            </p>
          </div>
        )}
      </main>

      {/* Footer Minimalista */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-neutral-900 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-neutral-600 text-[10px] mono uppercase tracking-widest">
          © {new Date().getFullYear()} emibytes architecture // All bytes reserved
        </div>
        <div className="flex gap-6 text-neutral-600 text-[10px] mono uppercase">
          <a href="#" className="hover:text-green-500 transition-colors">Documentation</a>
          <a href="#" className="hover:text-green-500 transition-colors">Api_Reference</a>
          <a href="#" className="hover:text-green-500 transition-colors">Status</a>
        </div>
      </footer>

      {/* Modal Estilo Terminal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/90 backdrop-blur-sm">
          <div className="bg-[#0a0a0a] border border-neutral-800 w-full max-w-xl shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="p-4 border-b border-neutral-900 flex justify-between items-center bg-black">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="ml-2 text-[10px] mono text-neutral-500 uppercase font-bold tracking-[0.2em]">New_Task_Initialization</span>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-neutral-700 hover:text-white mono text-xs">&times;</button>
            </div>
            <form onSubmit={handleAddTask} className="p-8 space-y-6">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-neutral-600 uppercase tracking-widest mono">01. Task_Title</label>
                <input 
                  required
                  type="text" 
                  placeholder="Define object identifier..."
                  className="w-full bg-black border border-neutral-900 focus:border-green-500/50 p-3 mono text-sm outline-none transition-all placeholder:text-neutral-800"
                  value={formData.title}
                  onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-neutral-600 uppercase tracking-widest mono">02. Data_Buffer</label>
                <textarea 
                  rows={3}
                  placeholder="Insert extended metadata..."
                  className="w-full bg-black border border-neutral-900 focus:border-green-500/50 p-3 mono text-sm outline-none transition-all resize-none placeholder:text-neutral-800"
                  value={formData.description}
                  onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-neutral-600 uppercase tracking-widest mono">03. Target_User</label>
                  <input 
                    required
                    type="text" 
                    placeholder="Handle..."
                    className="w-full bg-black border border-neutral-900 focus:border-green-500/50 p-3 mono text-sm outline-none transition-all"
                    value={formData.assignee}
                    onChange={e => setFormData(prev => ({ ...prev, assignee: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-neutral-600 uppercase tracking-widest mono">04. Cron_Deadline</label>
                  <input 
                    required
                    type="date" 
                    className="w-full bg-black border border-neutral-900 focus:border-green-500/50 p-3 mono text-sm outline-none transition-all [color-scheme:dark]"
                    value={formData.deadline}
                    onChange={e => setFormData(prev => ({ ...prev, deadline: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-neutral-950 border border-neutral-900 hover:bg-neutral-900 p-3 mono text-xs font-bold transition-all text-neutral-500"
                >
                  ABORT
                </button>
                <button 
                  type="submit"
                  className="flex-1 bg-green-500 hover:bg-green-400 text-black p-3 mono text-xs font-bold transition-all shadow-[0_0_20px_rgba(34,197,94,0.2)]"
                >
                  COMMIT_TASK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
