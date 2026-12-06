import { useEffect, useState } from "react";
import { getLevel } from "./levels";
import { clearScores, loadSave, setMuted } from "./storage";
import type { LevelDef, RunResult } from "./types";
import { PlayScreen } from "./ui/play";
import { DebriefScreen, HowToPlay, LevelSelect, TitleScreen } from "./ui/screens";

type Screen =
  | { name: "title" }
  | { name: "how" }
  | { name: "select" }
  | { name: "play"; levelId: string; seed: number }
  | { name: "debrief"; result: RunResult; isBest: boolean };

function freshSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: "title" });
  const [muted, setMute] = useState(() => loadSave().mute);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const titles: Record<Screen["name"], string> = {
      title: "Data Detective",
      how: "How to play · Data Detective",
      select: "Case cabinet · Data Detective",
      play: "Open case · Data Detective",
      debrief: "Case file · Data Detective",
    };
    document.title = titles[screen.name];
  }, [screen.name]);

  function openLevel(level: LevelDef) {
    setScreen({ name: "play", levelId: level.id, seed: freshSeed() });
  }

  return (
    <>
      {screen.name === "title" && (
        <TitleScreen
          muted={muted}
          onMute={() => setMute((value) => !value)}
          onPlay={() => setScreen({ name: "select" })}
          onHow={() => setScreen({ name: "how" })}
        />
      )}
      {screen.name === "how" && <HowToPlay onBack={() => setScreen({ name: "title" })} />}
      {screen.name === "select" && (
        <LevelSelect
          muted={muted}
          onMute={() => setMute((value) => !value)}
          revision={revision}
          onBack={() => setScreen({ name: "title" })}
          onOpen={openLevel}
          onClear={() => {
            clearScores();
            setRevision((value) => value + 1);
          }}
        />
      )}
      {screen.name === "play" && (
        <PlayScreen
          level={getLevel(screen.levelId)}
          seed={screen.seed}
          muted={muted}
          onMute={() => setMute((value) => !value)}
          onDone={(result, isBest) => {
            setRevision((value) => value + 1);
            setScreen({ name: "debrief", result, isBest });
          }}
        />
      )}
      {screen.name === "debrief" && (
        <DebriefScreen
          result={screen.result}
          isBest={screen.isBest}
          onReplay={() => setScreen({ name: "play", levelId: screen.result.round.levelId, seed: freshSeed() })}
          onCabinet={() => setScreen({ name: "select" })}
        />
      )}
    </>
  );
}
