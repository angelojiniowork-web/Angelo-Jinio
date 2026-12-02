import React, { useState } from 'react';
import { Heart, RotateCcw, Sparkles, CheckCircle2, ChevronRight, ChevronLeft } from 'lucide-react';

interface LetterModalProps {
  onClose: () => void;
  onRestart: () => void;
  flowersGiven?: boolean;
}

export const LetterModal: React.FC<LetterModalProps> = ({
  onClose,
  onRestart,
  flowersGiven = true,
}) => {
  const [activeTab, setActiveTab] = useState<'letter' | 'gallery'>('letter');
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

  const memoryPhotos = [
    {
      title: 'Makaturing Balcony Days',
      location: 'Makaturing, San Juan',
      caption: 'The very first place we shared under one roof. Midnight snacks, quiet routines, and realizing that home is a person.',
      accent: 'from-amber-500/20 to-sky-500/20',
      icon: '🔑',
    },
    {
      title: 'SM Megamall First Sight',
      location: 'Mega Fashion Hall',
      caption: 'In the middle of thousands of people rushing by, our eyes met for the first time. The awkward "Hi" that started everything.',
      accent: 'from-blue-500/20 to-indigo-500/20',
      icon: '🛂',
    },
    {
      title: 'Gongfu Hotpot Comfort',
      location: 'Our Favorite Booth',
      caption: 'Dipper bowls, spicy broth, and hearty laughter that melted away every long week.',
      accent: 'from-rose-500/20 to-orange-500/20',
      icon: '🍲',
    },
    {
      title: 'Tatalon Sincerity & Community',
      location: 'Flower Lane Arbor',
      caption: 'Where friends like Fukerat remind us how rare and pure your heart is.',
      accent: 'from-amber-500/20 to-emerald-500/20',
      icon: '✨',
    },
    {
      title: 'World Vision Dedication',
      location: 'Executive Headquarters',
      caption: 'Watching you excel professionally with dedication, empathy, and unwavering excellence.',
      accent: 'from-indigo-500/20 to-cyan-500/20',
      icon: '⭐',
    },
    {
      title: 'Quezon City Safe Harbor',
      location: 'Home with Negra & Duke',
      caption: 'Negra purring on the Persian rug and Duke chirping from the sofa. Our cozy sanctuary forever.',
      accent: 'from-rose-500/20 to-pink-500/20',
      icon: '🏡',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/88">
      <div className="w-full max-w-2xl bg-slate-900 border border-amber-400/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-950/40 via-slate-900 to-rose-950/40 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/50 overflow-hidden shrink-0 shadow-inner">
              <img
                src="/assets/aistudio/image_324d5a4a.png"
                alt="Gelo"
                className="w-full h-full object-cover object-top scale-[2.3] origin-top"
              />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <span>A Letter from Gelo</span>
                <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
              </h2>
              <div className="text-xs text-amber-300/80 font-medium">
                QC Residence · For Arky, with all my love
              </div>
            </div>
          </div>

          {/* Tab Selector */}
          <div className="flex items-center p-1 bg-slate-800 rounded-xl border border-white/5">
            <button
              onClick={() => setActiveTab('letter')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'letter' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
              }`}
            >
              The Letter
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'gallery' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
              }`}
            >
              Memories ({memoryPhotos.length})
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="px-6 py-4 overflow-y-auto space-y-4 flex-1 text-slate-200">
          {activeTab === 'letter' ? (
            <div className="space-y-2.5 leading-relaxed font-serif text-slate-100 text-[15px] md:text-base">
              <p className="font-sans text-xs tracking-widest uppercase font-semibold text-amber-400">
                To my beloved Arky,
              </p>

              <p>
                Happy 1st anniversary, mahal. Spending this past year with you has been such a blessing. We made it through a whole year of ups and downs, and I know those experiences only brought us closer together. I love you with all my heart.
              </p>

              <p>
                God knows how happy I am whenever I see you, your smile always feels special and helps me get through anything. You are my constant support system and my inspiration to live this life. I know we still have so much ahead of us, and we’ll make it through until the very end. Through all the simple moments we share and every problem we face, we stand together as one. I love you so much.
              </p>

              <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/20 italic text-amber-200 font-sans text-sm leading-relaxed">
                “You are my safe harbor, my favorite person, and my greatest blessing. The one I rest to, and the one who makes me smile effortlessly every single day.”
              </div>

              <p>
                Together with Negra curled up on the rug and Duke chirping from the sofa, our home is complete because you are here. I wish to have you lasting and forever in my life.
              </p>

              {flowersGiven && (
                <div
                  data-testid="letter-flower-gift"
                  className="p-3 rounded-2xl bg-gradient-to-r from-rose-500/15 via-pink-500/10 to-amber-500/15 border border-rose-400/30 flex items-center gap-3 font-sans"
                >
                  <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-xl shrink-0">
                    💐
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-rose-200">
                      Bouquet of Forever Flowers
                    </div>
                    <div className="text-xs text-slate-300 leading-snug mt-0.5">
                      Hand-wrapped roses, tulips, and golden blooms from Gelo for completing every stop of our adventure together.
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 text-center font-sans space-y-1">
                <h3
                  data-testid="anniversary-greeting"
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-amber-200 via-rose-300 to-pink-200 bg-clip-text text-transparent leading-tight"
                >
                  Happy Anniversary, my love!
                </h3>
                <div className="text-sm font-bold text-rose-300">— Gelo ❤️</div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Photo Showcase Carousel */}
              <div className="relative rounded-2xl bg-slate-800/80 p-6 border border-white/10 text-center flex flex-col items-center">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-3xl mb-3 shadow-md">
                  {memoryPhotos[selectedPhotoIndex].icon}
                </div>
                <h3 className="text-lg font-bold text-white">
                  {memoryPhotos[selectedPhotoIndex].title}
                </h3>
                <div className="text-xs text-amber-300 mb-3 font-medium">
                  {memoryPhotos[selectedPhotoIndex].location}
                </div>
                <p className="text-sm text-slate-300 max-w-md leading-relaxed">
                  {memoryPhotos[selectedPhotoIndex].caption}
                </p>

                {/* Prev / Next controls */}
                <div className="flex items-center justify-between w-full mt-6 pt-4 border-t border-white/10">
                  <button
                    onClick={() =>
                      setSelectedPhotoIndex((prev) => (prev > 0 ? prev - 1 : memoryPhotos.length - 1))
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-white flex items-center gap-1 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <div className="text-xs font-mono text-slate-400">
                    {selectedPhotoIndex + 1} / {memoryPhotos.length}
                  </div>
                  <button
                    onClick={() =>
                      setSelectedPhotoIndex((prev) => (prev < memoryPhotos.length - 1 ? prev + 1 : 0))
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-white flex items-center gap-1 transition-colors"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Grid of milestones */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {memoryPhotos.map((photo, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedPhotoIndex(idx)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedPhotoIndex === idx
                        ? 'bg-amber-500/20 border-amber-400 text-white shadow-md'
                        : 'bg-slate-800/40 border-slate-700/40 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-lg mb-1">{photo.icon}</div>
                    <div className="text-xs font-semibold truncate">{photo.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-slate-950/80 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            onClick={onRestart}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay Journey
          </button>

          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-bold text-sm shadow-xl hover:brightness-110 flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            I Love You Forever
          </button>
        </div>
      </div>
    </div>
  );
};
