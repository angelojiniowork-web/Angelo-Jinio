import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameWorld } from './game/world.ts';
import {
  INITIAL_MILESTONES,
  getActiveMilestone,
  completeMilestone,
  getDistance2D,
  getBearingAngle,
  areAllPriorMilestonesCompleted,
  canGiftGeloFlowers,
  createReadyForGeloMilestones,
} from './game/milestones.ts';
import { Milestone, InventoryItem, PlayerInput, GameState } from './game/types.ts';
import { SurfaceType } from './game/surfaces.ts';
import { HUD } from './components/HUD.tsx';
import { DialogueBox } from './components/DialogueBox.tsx';
import { LetterModal } from './components/LetterModal.tsx';
import { RiddleModal } from './components/RiddleModal.tsx';
import { VirtualJoystick } from './components/VirtualJoystick.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { PauseModal } from './components/PauseModal.tsx';
import { Camera, EyeOff, X } from 'lucide-react';
import { audioManager } from './game/audio.ts';
import { voiceService } from './game/voiceService.ts';
import {
  buildScreenshotFilename,
  shouldShowWorldGuide,
  triggerImageDownload,
} from './game/photoMode.ts';
import {
  MilestoneRiddle,
  getRiddleForMilestone,
  shouldAskRiddleBeforeItem,
} from './game/riddles.ts';
import {
  WeatherCondition,
  WeatherToastData,
  buildWeatherChangeToast,
  getWeatherForMilestone,
} from './game/weather.ts';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<GameWorld | null>(null);

  // Game state
  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const [milestones, setMilestones] = useState<Milestone[]>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('spawn') === 'gelo' && params.get('ready') === '1') {
        return createReadyForGeloMilestones();
      }
    }
    return INITIAL_MILESTONES;
  });
  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('spawn') === 'gelo' && params.get('ready') === '1') {
        return INITIAL_MILESTONES.filter((m) => m.id < 6 && m.inventoryItem).map(
          (m) => m.inventoryItem!
        );
      }
    }
    return [];
  });
  const [isMuted, setIsMuted] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [awaitingCauldronDip, setAwaitingCauldronDip] = useState(false);
  const [pendingRiddle, setPendingRiddle] = useState<{
    milestone: Milestone;
    riddle: MilestoneRiddle;
  } | null>(null);
  const [isPhotoMode, setIsPhotoMode] = useState(false);
  const [photoBarHidden, setPhotoBarHidden] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [lastPhotoSaved, setLastPhotoSaved] = useState<string | null>(null);

  // Active dialogue state
  const [dialogue, setDialogue] = useState<{
    speaker: string;
    role?: string;
    lines: string[];
    actionPrompt?: string;
    milestoneId?: number;
  } | null>(null);

  // HUD tracking
  const [interactionPrompt, setInteractionPrompt] = useState<string | null>(null);
  const [playerCoords, setPlayerCoords] = useState<{
    x: number;
    y: number;
    z: number;
    bearing: number;
    surface: SurfaceType;
  }>({ x: 0, y: 0, z: 22, bearing: Math.PI, surface: 'grass' });
  const [isSprinting, setIsSprinting] = useState(false);

  // Keyboard input state
  const inputRef = useRef<PlayerInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    interact: false,
  });

  // Mobile joystick input
  const joystickVector = useRef({ x: 0, y: 0 });

  const activeMilestone = getActiveMilestone(milestones);
  const allMilestonesCompleted = milestones.every((m) => m.completed);
  const flowersGiven = canGiftGeloFlowers(milestones);
  const activeTargetCoords: [number, number, number] =
    activeMilestone.id === 3 && awaitingCauldronDip
      ? [60, 0, -15]
      : activeMilestone.npcPosition;
  const nextPersonLabel =
    activeMilestone.id === 3 && awaitingCauldronDip
      ? 'Gongfu Cauldron'
      : activeMilestone.npcName;
  const distanceToActive = getDistance2D(playerCoords, activeTargetCoords);
  const bearingToActive = getBearingAngle(playerCoords, {
    x: activeTargetCoords[0],
    z: activeTargetCoords[2],
  });
  const currentWeather: WeatherCondition = (() => {
    if (typeof window !== 'undefined') {
      const override = new URLSearchParams(window.location.search).get('weather');
      if (override === 'sunny' || override === 'rainy' || override === 'foggy') {
        return override;
      }
    }
    return getWeatherForMilestone(activeMilestone.id, allMilestonesCompleted);
  })();
  const prevWeatherRef = useRef<WeatherCondition>(currentWeather);
  const [weatherToast, setWeatherToast] = useState<WeatherToastData | null>(null);
  const weatherToastTimerRef = useRef<number | null>(null);

  const clearWeatherToast = useCallback(() => {
    if (weatherToastTimerRef.current !== null) {
      window.clearTimeout(weatherToastTimerRef.current);
      weatherToastTimerRef.current = null;
    }
    setWeatherToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (weatherToastTimerRef.current !== null) {
        window.clearTimeout(weatherToastTimerRef.current);
      }
    };
  }, []);

  // Check URL ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startGame();
    }
  }, []);

  // Update body dataset state and world state for Ultra Mode testing
  useEffect(() => {
    document.body.dataset.state = gameState;
    document.body.dataset.photoMode = isPhotoMode ? 'true' : 'false';
    document.body.dataset.weather = currentWeather;
    document.body.dataset.flowersGiven = flowersGiven ? 'true' : 'false';
    if (worldRef.current) {
      worldRef.current.isTitleScreen = gameState === 'title';
      worldRef.current.paused = gameState === 'paused';
      if (gameState === 'title' || gameState === 'paused') {
        worldRef.current.renderSingleFrame();
      }
    }
  }, [gameState, isPhotoMode, currentWeather, flowersGiven]);

  // Toast notification helper
  const showToast = (msg: string, duration: number = 4000) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((current) => (current === msg ? null : current));
    }, duration);
  };

  // Initialize Three.js scene once
  useEffect(() => {
    if (!mountRef.current) return;

    const world = new GameWorld(mountRef.current, {
      onInteractionAvailable: (prompt) => {
        setInteractionPrompt(prompt);
      },
      onPlayerPositionUpdate: (pos) => {
        setPlayerCoords(pos);
      },
    });
    world.isTitleScreen = gameState === 'title';

    const params = new URLSearchParams(window.location.search);
    if (params.get('spawn') === 'gelo') {
      world.playerPos.set(-40, 0, 24.2);
      world.arky.root.position.copy(world.playerPos);
      world.cameraYaw = 0;
      world.updateCamera(1.0);
    }

    worldRef.current = world;

    // Window resize handler
    const handleResize = () => {
      if (mountRef.current && worldRef.current) {
        worldRef.current.resize(mountRef.current.clientWidth, mountRef.current.clientHeight);
      }
    };
    window.addEventListener('resize', handleResize);

    // Physics tick loop
    let lastTick = performance.now();
    let tickHandle: number;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTick) * 0.001, 0.05);
      lastTick = now;

      if (worldRef.current && (gameStateRef.current === 'playing' || gameStateRef.current === 'dialogue')) {
        // Merge keyboard and 360-degree circular joystick input
        const effectiveInput: PlayerInput = {
          forward: inputRef.current.forward,
          backward: inputRef.current.backward,
          left: inputRef.current.left,
          right: inputRef.current.right,
          analogX: joystickVector.current.x,
          analogY: joystickVector.current.y,
          sprint: inputRef.current.sprint,
          interact: inputRef.current.interact,
        };

        worldRef.current.updatePlayerPhysics(effectiveInput, dt);
      }

      tickHandle = requestAnimationFrame(tick);
    };

    tickHandle = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(tickHandle);
      window.removeEventListener('resize', handleResize);
      world.destroy();
    };
  }, []);

  // Smoothly transition skybox, fog, lighting, and weather particles as milestones advance
  useEffect(() => {
    if (!worldRef.current) return;
    const prev = prevWeatherRef.current;
    if (prev !== currentWeather) {
      prevWeatherRef.current = currentWeather;
      worldRef.current.setWeather(currentWeather, false);

      if (gameStateRef.current !== 'title') {
        const toast = buildWeatherChangeToast(
          prev,
          currentWeather,
          allMilestonesCompleted ? undefined : activeMilestone.name
        );
        if (toast) {
          if (weatherToastTimerRef.current !== null) {
            window.clearTimeout(weatherToastTimerRef.current);
          }
          setWeatherToast(toast);
          weatherToastTimerRef.current = window.setTimeout(() => {
            setWeatherToast(null);
            weatherToastTimerRef.current = null;
          }, 4200);
        }
      }
    } else {
      worldRef.current.setWeather(currentWeather, true);
    }
  }, [currentWeather, activeMilestone.name, allMilestonesCompleted]);

  // Update Waypoint & 3D Line Guide in world when active milestone or completion state changes
  useEffect(() => {
    if (!worldRef.current) return;
    const showGuide = shouldShowWorldGuide({
      allMilestonesCompleted,
      isVictory: gameState === 'victory',
      showLetterModal,
      isPhotoMode,
    });
    worldRef.current.particles.setWaypointTarget(activeTargetCoords);
    worldRef.current.setGuideTarget(activeTargetCoords, showGuide);
  }, [activeMilestone, awaitingCauldronDip, allMilestonesCompleted, gameState, showLetterModal, isPhotoMode]);

  const captureWorldScreenshot = useCallback(() => {
    if (!worldRef.current) return;
    audioManager.unlockSync();
    audioManager.playCameraShutter();
    const dataUrl = worldRef.current.captureScreenshotDataUrl();
    const filename = buildScreenshotFilename(activeMilestone.name);
    triggerImageDownload(dataUrl, filename);

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    setLastPhotoSaved(filename);
    window.setTimeout(() => {
      setLastPhotoSaved((current) => (current === filename ? null : current));
    }, 3200);
  }, [activeMilestone.name]);

  const togglePhotoMode = useCallback(() => {
    setIsPhotoMode((prev) => {
      const next = !prev;
      setPhotoBarHidden(false);
      return next;
    });
  }, []);

  // Keyboard input listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'KeyC' && gameState === 'playing' && !e.repeat) {
        e.preventDefault();
        togglePhotoMode();
        return;
      }

      if (isPhotoMode && gameState === 'playing') {
        if (e.code === 'Escape') {
          e.preventDefault();
          setIsPhotoMode(false);
          setPhotoBarHidden(false);
          return;
        }
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          captureWorldScreenshot();
          return;
        }
        if (e.code === 'KeyH' && !e.repeat) {
          e.preventDefault();
          setPhotoBarHidden((prev) => !prev);
          return;
        }
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'playing') {
          e.preventDefault();
          inputRef.current = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            sprint: false,
            interact: false,
          };
          joystickVector.current = { x: 0, y: 0 };
          setIsSprinting(false);
          setIsPhotoMode(false);
          setPhotoBarHidden(false);
          setGameState('paused');
          return;
        }
        if (gameState === 'paused') {
          e.preventDefault();
          setGameState('playing');
          return;
        }
      }

      if (gameState !== 'playing') return;

      if (e.code === 'KeyW' || e.code === 'ArrowUp') inputRef.current.forward = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inputRef.current.backward = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inputRef.current.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inputRef.current.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        inputRef.current.sprint = true;
        setIsSprinting(true);
      }
      if (e.code === 'KeyE' && !isPhotoMode) {
        triggerInteraction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') inputRef.current.forward = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inputRef.current.backward = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inputRef.current.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inputRef.current.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        inputRef.current.sprint = false;
        setIsSprinting(false);
      }
    };

    const onBlur = () => {
      // Clear held keys on blur
      inputRef.current = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        sprint: false,
        interact: false,
      };
      setIsSprinting(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [gameState, interactionPrompt, activeMilestone, milestones, isPhotoMode, togglePhotoMode, captureWorldScreenshot]);

  // Handle interaction with nearby target
  const triggerInteraction = () => {
    audioManager.unlockSync();
    if (!worldRef.current) return;
    const target = worldRef.current.nearbyTarget;
    if (!target) return;

    if (target.type === 'cat_negra') {
      // Pet Negra
      worldRef.current.currentAnimState = 'pet';
      audioManager.playCatPurr();
      worldRef.current.particles.spawnHeartParticles(worldRef.current.catNegra.pos, 8);
      showToast('*Purr... Negra rolls on her back happily!* 🐈‍⬛');
      setTimeout(() => {
        if (worldRef.current) worldRef.current.currentAnimState = 'idle';
      }, 1600);
      return;
    }

    if (target.type === 'cat_duke') {
      // Pet Duke
      worldRef.current.currentAnimState = 'pet';
      audioManager.playCatChirp();
      worldRef.current.particles.spawnHeartParticles(worldRef.current.catDuke.pos, 8);
      showToast('*Prrrt! Duke rubs his cheek against your fingers!* 🐱');
      setTimeout(() => {
        if (worldRef.current) worldRef.current.currentAnimState = 'idle';
      }, 1600);
      return;
    }

    if (target.type === 'hotpot') {
      // Gongfu Hotpot Dipping Mini-Task
      worldRef.current.currentAnimState = 'wave';
      audioManager.playHotpotDip();
      worldRef.current.particles.spawnHeartParticles(worldRef.current.hotpotPos, 12);
      showToast('🍲 You dipped tender beef into the bubbling broth! Warm comfort shared.');

      setTimeout(() => {
        if (worldRef.current) worldRef.current.currentAnimState = 'idle';
      }, 1800);

      // If Destination 3 is active, challenge with riddle before awarding Aromatic Broth Spoon
      if (activeMilestone.id === 3 && !activeMilestone.completed) {
        if (attemptMilestoneCompletion(3)) {
          setAwaitingCauldronDip(false);
        }
      }

      return;
    }

    if (target.type === 'npc') {
      // Match NPC with milestone dialogue
      const milestone = milestones.find((m) => m.npcName === target.name);
      if (milestone) {
        if (milestone.id === 6 && !areAllPriorMilestonesCompleted(milestones, 6)) {
          worldRef.current.setDialogueState(milestone.npcName);
          setGameState('dialogue');
          setDialogue({
            speaker: milestone.npcName,
            role: milestone.npcRole,
            lines: [
              'Uy, Arky! Ang excited mo naman umuwi dito sa QC!',
              "Pero may special surprise at flowers akong hinahanda para sa'yo once madaanan mo lahat ng stops natin—from Makaturing, SM Megamall, Gongfu Hotpot, Tatalon, hanggang World Vision.",
              'Tapusin mo muna lahat ng adventures sa guide path, tapos balik ka agad sa akin ha? Hihintayin kita!',
            ],
            actionPrompt: 'Tapusin muna ang natitirang stops sa journey bago bumalik kay Gelo.',
            milestoneId: undefined,
          });
          return;
        }

        if (milestone.id === 6 && milestone.completed) {
          worldRef.current.setDialogueState(milestone.npcName);
          setGameState('dialogue');
          setDialogue({
            speaker: milestone.npcName,
            role: milestone.npcRole,
            lines: [
              "Bagay na bagay sa'yo 'yang Bouquet of Forever Flowers, Arky!",
              'Enjoy exploring QC Residence kasama sina Negra at Duke—o press [C] anytime for a souvenir photo!',
            ],
            actionPrompt: 'Patuloy lang sa pag-explore habang hawak ang flowers galing kay Gelo.',
            milestoneId: undefined,
          });
          return;
        }

        worldRef.current.setDialogueState(milestone.npcName);
        setGameState('dialogue');
        setDialogue({
          speaker: milestone.npcName,
          role: milestone.npcRole,
          lines: milestone.dialogue.lines,
          actionPrompt: milestone.dialogue.actionPrompt,
          milestoneId: milestone.id,
        });
      }
    }
  };

  // Complete milestone progression
  const completeActiveMilestone = (milestoneId: number) => {
    const { updatedMilestones, newInventoryItem, isGameComplete } = completeMilestone(
      milestones,
      milestoneId
    );

    setMilestones(updatedMilestones);

    if (newInventoryItem) {
      setInventory((prev) => [...prev, newInventoryItem]);
      showToast(`✨ Received: [${newInventoryItem.name}]!`);
    }

    // Special milestone effects
    if (milestoneId === 4) {
      // Tatalon Fukerat Blessing Aura
      if (worldRef.current) {
        worldRef.current.particles.auraActive = true;
      }
      audioManager.playBlessingChime();
      showToast('🌟 Fukerat bestowed a shimmering Golden Blessing Aura upon you!');
    }

    if (milestoneId === 6 && isGameComplete) {
      // Climax at QC House with Gelo — gift the Bouquet of Forever Flowers!
      if (worldRef.current) {
        worldRef.current.completeGeloFlowerGift();
      }
      audioManager.playCelebrationFanfare();
      showToast('💐 Gelo gave you a Bouquet of Forever Flowers!');
      setGameState('victory');
      setShowLetterModal(true);
    }
  };

  // Gate item-bearing milestones behind their destination riddle
  const attemptMilestoneCompletion = (milestoneId: number): boolean => {
    const targetMilestone = milestones.find((m) => m.id === milestoneId);
    if (targetMilestone && shouldAskRiddleBeforeItem(targetMilestone)) {
      const riddle = getRiddleForMilestone(milestoneId);
      if (riddle) {
        setPendingRiddle({ milestone: targetMilestone, riddle });
        setGameState('riddle');
        return false;
      }
    }

    completeActiveMilestone(milestoneId);
    return true;
  };

  const handleRiddleSolved = () => {
    if (!pendingRiddle) return;
    const solvedMilestoneId = pendingRiddle.milestone.id;
    setPendingRiddle(null);
    if (solvedMilestoneId === 3) {
      setAwaitingCauldronDip(false);
    }
    setGameState('playing');
    completeActiveMilestone(solvedMilestoneId);
  };

  const handleRiddleCancel = () => {
    setPendingRiddle(null);
    setGameState('playing');
    showToast('Sagutin muna ang riddle bago makuha ang item!');
  };

  const handleAudioLevelChange = useCallback((lvl: number) => {
    if (worldRef.current) {
      worldRef.current.speakingAudioLevel = lvl;
    }
  }, []);

  const handleDialogueComplete = () => {
    voiceService.stop();
    if (worldRef.current) {
      worldRef.current.setDialogueState(null);
    }

    const completedMilestoneId = dialogue?.milestoneId;
    setDialogue(null);

    if (completedMilestoneId && completedMilestoneId === activeMilestone.id && !activeMilestone.completed) {
      // If it's Gongfu, dialogue prompts Arky to dip meat at cauldron before the riddle & item
      if (completedMilestoneId === 3) {
        setAwaitingCauldronDip(true);
        setGameState('playing');
        showToast('👉 Walk up to the copper cauldron and press [E] to dip meat into the broth!');
        return;
      }

      const immediatelyCompleted = attemptMilestoneCompletion(completedMilestoneId);
      if (!immediatelyCompleted) {
        // Stay in 'riddle' state while RiddleModal is active
        return;
      }
    }

    setGameState((prev) => (prev === 'victory' ? 'victory' : 'playing'));
  };

  const startGame = () => {
    setGameState('playing');
    if (worldRef.current) {
      worldRef.current.isTitleScreen = false;
      worldRef.current.paused = false;
    }
    audioManager.initCtx();
    audioManager.crossFadeToZone('makaturing', 1.5);
    showToast('🌟 Journey started! Head toward the beacon at Makaturing.');
  };

  const pauseGame = () => {
    inputRef.current = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      interact: false,
    };
    joystickVector.current = { x: 0, y: 0 };
    setIsSprinting(false);
    setIsPhotoMode(false);
    setPhotoBarHidden(false);
    setGameState('paused');
  };

  const resumeGame = () => {
    setGameState('playing');
  };

  const backToTitle = () => {
    voiceService.stop();
    setDialogue(null);
    setPendingRiddle(null);
    setShowLetterModal(false);
    setIsPhotoMode(false);
    setPhotoBarHidden(false);
    prevWeatherRef.current = 'sunny';
    clearWeatherToast();
    setMilestones(INITIAL_MILESTONES);
    setInventory([]);
    setAwaitingCauldronDip(false);
    setInteractionPrompt(null);
    setPlayerCoords({ x: 0, y: 0, z: 22, bearing: Math.PI, surface: 'grass' });
    if (worldRef.current) {
      worldRef.current.resetToSpawn();
    }
    setGameState('title');
  };

  const toggleMute = () => {
    audioManager.initCtx();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioManager.setMuted(nextMuted);
    if (nextMuted) {
      voiceService.stop();
    }
  };

  const restartGame = () => {
    voiceService.stop();
    setDialogue(null);
    setPendingRiddle(null);
    setIsPhotoMode(false);
    setPhotoBarHidden(false);
    prevWeatherRef.current = 'sunny';
    clearWeatherToast();
    setMilestones(INITIAL_MILESTONES);
    setInventory([]);
    setShowLetterModal(false);
    setAwaitingCauldronDip(false);
    setInteractionPrompt(null);
    setPlayerCoords({ x: 0, y: 0, z: 22, bearing: Math.PI, surface: 'grass' });
    setGameState('playing');
    if (worldRef.current) {
      worldRef.current.resetToSpawn();
    }
    showToast('Journey restarted! Walk ahead toward Makaturing.');
  };

  const completedCount = milestones.filter((m) => m.completed).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans">
      {/* 3D WebGL Canvas Mount Container */}
      <div ref={mountRef} className="absolute inset-0 z-0 touch-none" />

      {/* Title Screen Overlay */}
      {gameState === 'title' && <TitleScreen onStart={startGame} />}

      {/* In-Game HUD (Hidden during Photo Mode or Title Screen) */}
      {gameState !== 'title' && !isPhotoMode && (
        <HUD
          activeMilestone={activeMilestone}
          nextPersonLabel={allMilestonesCompleted ? undefined : nextPersonLabel}
          milestones={milestones}
          playerCoords={playerCoords}
          distanceToActive={distanceToActive}
          bearingToActive={bearingToActive}
          interactionPrompt={
            gameState === 'dialogue' || gameState === 'paused' || gameState === 'riddle'
              ? null
              : interactionPrompt
          }
          inventory={inventory}
          isMuted={isMuted}
          onToggleMute={toggleMute}
          onPause={gameState === 'playing' ? pauseGame : undefined}
          onEnterPhotoMode={gameState === 'playing' ? togglePhotoMode : undefined}
          notificationMessage={notification}
          weatherToast={weatherToast}
          hideBottomBar={gameState === 'dialogue' || gameState === 'paused' || gameState === 'riddle'}
          weather={currentWeather}
          flowersGiven={flowersGiven}
        />
      )}

      {/* Photo Mode Minimal Floating Controls & Shutter Flash */}
      {gameState === 'playing' && isPhotoMode && (
        <>
          {shutterFlash && (
            <div className="fixed inset-0 z-40 bg-white/85 pointer-events-none" />
          )}

          {lastPhotoSaved && (
            <div
              data-testid="photo-saved-toast"
              className="fixed top-5 left-1/2 -translate-x-1/2 z-40 bg-slate-950/92 text-emerald-300 border border-emerald-400/40 px-4 py-2 rounded-full text-xs font-medium shadow-2xl pointer-events-none"
            >
              Saved {lastPhotoSaved}
            </div>
          )}

          {!photoBarHidden && (
            <div
              data-testid="photo-mode-bar"
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 bg-slate-950/92 text-white px-3.5 py-2 rounded-full border border-white/15 shadow-2xl flex items-center gap-2.5 text-xs"
            >
              <button
                type="button"
                tabIndex={-1}
                data-testid="photo-snap-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  captureWorldScreenshot();
                }}
                className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-bold flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Take Photo</span>
                <kbd className="bg-slate-950/20 px-1.5 py-0.5 rounded text-[10px] font-mono">Space</kbd>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="photo-hide-bar-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setPhotoBarHidden(true);
                }}
                className="px-2.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                title="Hide bar (H)"
              >
                <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                <kbd className="text-[10px] font-mono text-amber-300">H</kbd>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="photo-exit-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setIsPhotoMode(false);
                  setPhotoBarHidden(false);
                }}
                className="px-2.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                title="Exit Photo Mode (C / Esc)"
              >
                <X className="w-3.5 h-3.5 text-slate-400" />
                <span>Exit</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <PauseModal
          completedCount={completedCount}
          totalMilestones={milestones.length}
          collectedCount={inventory.length}
          currentDestination={activeMilestone.name}
          nextPerson={nextPersonLabel}
          distanceMeters={distanceToActive}
          onResume={resumeGame}
          onRestart={restartGame}
          onBackToTitle={backToTitle}
        />
      )}

      {/* Voice Dialogue Overlay */}
      {gameState === 'dialogue' && dialogue && (
        <DialogueBox
          speaker={dialogue.speaker}
          role={dialogue.role}
          lines={dialogue.lines}
          actionPrompt={dialogue.actionPrompt}
          isMuted={isMuted}
          onAudioLevelChange={handleAudioLevelChange}
          onComplete={handleDialogueComplete}
        />
      )}

      {/* Item Riddle Gate Modal */}
      {gameState === 'riddle' && pendingRiddle?.milestone.inventoryItem && (
        <RiddleModal
          riddle={pendingRiddle.riddle}
          rewardItem={pendingRiddle.milestone.inventoryItem}
          onSolved={handleRiddleSolved}
          onCancel={handleRiddleCancel}
        />
      )}

      {/* Climax Letter Modal */}
      {showLetterModal && (
        <LetterModal
          onClose={() => {
            setShowLetterModal(false);
            setGameState('playing');
          }}
          onRestart={restartGame}
          flowersGiven={flowersGiven}
        />
      )}

      {/* Mobile Virtual Joystick & Action Button (Hidden in Photo Mode) */}
      {gameState === 'playing' && !isPhotoMode && (
        <VirtualJoystick
          onMove={(vec) => {
            joystickVector.current = vec;
          }}
          onSprintToggle={(sprint) => {
            inputRef.current.sprint = sprint;
            setIsSprinting(sprint);
          }}
          onInteract={triggerInteraction}
          interactionPrompt={interactionPrompt}
          isSprinting={isSprinting}
        />
      )}
    </div>
  );
}
