import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Briefcase,
  Calculator,
  ChevronRight,
  Cpu,
  FlaskConical,
  Globe,
  Grid,
  Search,
  Sparkles,
  TreePine
} from 'lucide-react';
import type { AcademicTopic, Unit } from '../../../types';
import type { StudentTab } from '../StudentView';

interface StitchLearningHubProps {
  academicTopics: AcademicTopic[];
  units: Unit[];
  vocabCount: number;
  isYoungLearner?: boolean;
  onSelectTab: (tab: StudentTab) => void;
  onOpenAcademicModule: () => void;
}

interface HubSubjectCard {
  id: string;
  title: string;
  description: string;
  category: 'stem' | 'literacy' | 'career';
  completedUnits: number;
  totalUnits: number;
  icon: React.ReactNode;
  iconBg: string;
  onClick: () => void;
}

export const StitchLearningHub: React.FC<StitchLearningHubProps> = ({
  academicTopics,
  units,
  vocabCount,
  isYoungLearner = false,
  onSelectTab,
  onOpenAcademicModule
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'stem' | 'literacy' | 'career'>('all');

  const subjects: HubSubjectCard[] = useMemo(() => {
    const map = new Map<string, AcademicTopic[]>();
    for (const t of academicTopics) {
      const subj = t.subject || 'General Studies';
      const arr = map.get(subj) || [];
      arr.push(t);
      map.set(subj, arr);
    }

    const dynamicCards: HubSubjectCard[] = Array.from(map.entries()).map(([subj, list]) => {
      const lower = subj.toLowerCase();
      const isStem = /math|science|phys|chem|bio|stem|tech|cod|comp|eng/.test(lower);
      const isCareer = /career|business|econ|lead|work/.test(lower);
      const completed = list.filter((x: any) => Boolean(x.completed)).length;
      return {
        id: `subj_${subj}`,
        title: subj,
        description: list.slice(0, 2).map((x) => x.title).join(' • ') || 'Interactive lessons & exercises',
        category: isStem ? 'stem' : isCareer ? 'career' : 'literacy',
        completedUnits: completed,
        totalUnits: Math.max(1, list.length),
        icon: /math/.test(lower) ? (
          <Calculator className="w-5 h-5" />
        ) : /comp|cod|tech/.test(lower) ? (
          <Cpu className="w-5 h-5" />
        ) : isStem ? (
          <FlaskConical className="w-5 h-5" />
        ) : (
          <Globe className="w-5 h-5" />
        ),
        iconBg: isStem ? 'bg-[#D2F4E8] text-[#064030]' : 'bg-[#DAE4E7] text-[#00535E]',
        onClick: onOpenAcademicModule
      };
    });

    const allLessons = units.flatMap((u) => u.lessons || []);
    const doneLessons = allLessons.filter((l) => l.completed).length;

    const coreCards: HubSubjectCard[] = [
      {
        id: 'core_language_tree',
        title: 'Academic Language Tree',
        description: 'Structured reading, grammar, speaking & fluency units',
        category: 'literacy',
        completedUnits: doneLessons,
        totalUnits: Math.max(1, allLessons.length),
        icon: <TreePine className="w-5 h-5" />,
        iconBg: 'bg-[#DAE4E7] text-[#00535E]',
        onClick: () => onSelectTab('language')
      },
      {
        id: 'core_vocab_vault',
        title: 'Vocabulary & Phonics Quiz',
        description: `${vocabCount.toLocaleString()} curated words with phonetics & audio`,
        category: 'literacy',
        completedUnits: Math.min(vocabCount, 12),
        totalUnits: Math.max(12, Math.min(50, vocabCount)),
        icon: <BookOpen className="w-5 h-5" />,
        iconBg: 'bg-[#FEF3C7] text-[#78350F]',
        onClick: () => onSelectTab('vocab_quiz')
      },
      {
        id: 'core_universal_arena',
        title: 'Universal Learning Arena',
        description: 'Age-adaptive quests, reading & problem solving (5 Cohorts)',
        category: 'stem',
        completedUnits: 1,
        totalUnits: 5,
        icon: <Grid className="w-5 h-5" />,
        iconBg: 'bg-[#DAE4E7] text-[#00535E]',
        onClick: () => onSelectTab('cohorts')
      },
      {
        id: 'core_question_solver',
        title: 'AI Question Solver',
        description: 'Upload or type any problem for step-by-step explanations',
        category: 'stem',
        completedUnits: 1,
        totalUnits: 1,
        icon: <Sparkles className="w-5 h-5" />,
        iconBg: 'bg-[#D2F4E8] text-[#064030]',
        onClick: () => onSelectTab('solver')
      }
    ];

    if (!isYoungLearner) {
      coreCards.push({
        id: 'core_career',
        title: 'Career & Portfolio Studio',
        description: 'Roadmaps, resume builder & skill certificates',
        category: 'career',
        completedUnits: 1,
        totalUnits: 3,
        icon: <Briefcase className="w-5 h-5" />,
        iconBg: 'bg-[#DAE4E7] text-[#00535E]',
        onClick: () => onSelectTab('career')
      });
    }

    return [...dynamicCards, ...coreCards];
  }, [academicTopics, units, vocabCount, isYoungLearner, onSelectTab, onOpenAcademicModule]);

  const filtered = subjects.filter((s) => {
    const matchCat = filter === 'all' || s.category === filter;
    const q = query.trim().toLowerCase();
    const matchQ = !q || s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Search & Filter Bar */}
      <section aria-label="Search and filter subjects" className="flex flex-col gap-3">
        <div className="relative">
          <Search className="w-5 h-5 text-[#3F484A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subjects, topics, or lessons..."
            aria-label="Search subjects, topics, or lessons"
            className="w-full min-h-[44px] pl-11 pr-4 py-2.5 rounded-xl bg-white border border-[#BEC8CB] text-sm text-[#181C1D] placeholder:text-[#3F484A] focus:outline-none focus:border-[#00535E] focus:ring-1 focus:ring-[#00535E]"
          />
        </div>

        <div
          role="tablist"
          aria-label="Subject categories"
          className="inline-flex flex-wrap p-1 rounded-xl bg-[#F1F4F5] border border-[#BEC8CB]/60 gap-1 self-start"
        >
          {(
            [
              ['all', 'All'],
              ['stem', 'STEM'],
              ['literacy', 'Literacy'],
              ...(!isYoungLearner ? [['career', 'Career'] as const] : [])
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={filter === id}
              onClick={() => setFilter(id)}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                filter === id ? 'bg-white text-[#00535E] shadow-xs' : 'text-[#3F484A] hover:text-[#181C1D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* AI STEM Tutor Callout Banner (Stitch Primary Teal) */}
      <section aria-labelledby="stitch-stem-tutor-banner">
        <button
          type="button"
          onClick={() => onSelectTab('tutor')}
          className="w-full bg-[#00535E] hover:bg-[#0F6D7A] text-white rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0F6D7A] text-[#9FECFB] flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 id="stitch-stem-tutor-banner" className="stitch-headline text-base font-bold text-white">
                Ask AI STEM Tutor
              </h2>
              <p className="text-xs text-[#9FECFB] truncate">
                Instant step-by-step math &amp; science explanations
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-white shrink-0" />
        </button>
      </section>

      {/* Subject Cards Grid */}
      <section aria-labelledby="stitch-subjects-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-subjects-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Subjects
          </h2>
          <span className="text-xs font-semibold text-[#3F484A] stitch-mono">
            {filtered.length} {filtered.length === 1 ? 'subject' : 'subjects'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-8 text-center flex flex-col items-center gap-2">
            <Search className="w-8 h-8 text-[#6F797B]" />
            <p className="text-sm font-bold text-[#181C1D]">No matching subjects found</p>
            <p className="text-xs text-[#3F484A]">Try a different search keyword or switch back to All categories.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
              className="mt-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#00535E] text-white text-xs font-semibold cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((subj) => {
              const pct = Math.min(100, Math.round((subj.completedUnits / Math.max(1, subj.totalUnits)) * 100));
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={subj.onClick}
                  className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col gap-3 hover:bg-[#F1F4F5] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${subj.iconBg}`}>
                        {subj.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="stitch-headline text-base font-bold text-[#181C1D] truncate">{subj.title}</h3>
                        <p className="text-xs text-[#3F484A] line-clamp-1">{subj.description}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#3F484A] stitch-mono">
                        {subj.completedUnits} of {subj.totalUnits} units
                      </span>
                      <span className="text-[#00535E] font-semibold stitch-mono">{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#ECEEEF] overflow-hidden">
                      <div className="h-full rounded-full bg-[#00535E]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
