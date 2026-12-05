import { useGameStore } from './store';
import { GameScreen } from '../ui/GameScreen';
import { LoginScreen } from '../ui/LoginScreen';
import { StartScreen } from '../ui/StartScreen';
import { LouvreScreen } from '../louvre/LouvreScreen';

export default function App() {
  const screen = useGameStore((state) => state.screen);
  const run = useGameStore((state) => state.louvreRun);
  if (screen === 'login') return <LoginScreen />;
  if (screen === 'menu') return <StartScreen />;
  if (screen === 'louvre') return <LouvreScreen key={run} />;
  return <GameScreen />;
}
