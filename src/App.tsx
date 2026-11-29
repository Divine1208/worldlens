import { useApp } from './store/AppContext';
import { Header } from './components/Header';
import { Home, News } from './views/Feed';
import { StoryReader } from './views/StoryReader';
import { MarketGaps } from './views/MarketGaps';
import { Opportunities } from './views/Opportunities';
import { Jobs } from './views/Jobs';
import { Knowledge, Saved } from './views/Knowledge';
import { SideDrawer } from './components/SideDrawer';
import { HealthModal, VaultModal } from './components/Modals';

export default function App() {
  const { view } = useApp();
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <Header />
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-7 sm:px-5 md:pb-12">
        {view.name === 'home' && <Home />}
        {view.name === 'news' && <News key={view.cat ?? 'all'} initialCat={view.cat} />}
        {view.name === 'story' && <StoryReader id={view.id} />}
        {view.name === 'jobs' && <Jobs />}
        {view.name === 'gaps' && <MarketGaps />}
        {view.name === 'opps' && <Opportunities />}
        {view.name === 'saved' && <Saved />}
        {view.name === 'knowledge' && <Knowledge />}
      </main>
      <SideDrawer />
      <HealthModal />
      <VaultModal />
    </div>
  );
}
