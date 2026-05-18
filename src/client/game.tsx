import './index.css';

import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

const CANVAS_WIDTH = 400;
const CANVAS_HEIGHT = 600;
const PADDLE_WIDTH = 80;
const PADDLE_HEIGHT = 15;
const BALL_RADIUS = 10;

export const App = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const [playerScore, setPlayerScore] = useState(0);
  const [computerScore, setComputerScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  
  // Game state stored in refs to avoid re-rendering
  const gameState = useRef({
    ball: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2, vx: 4, vy: 5 },
    player: { x: CANVAS_WIDTH / 2 - PADDLE_WIDTH / 2, y: CANVAS_HEIGHT - 30 },
    computer: { x: CANVAS_WIDTH / 2 - PADDLE_WIDTH / 2, y: 15 },
    isRunning: true,
    confetti: [] as any[],
  });

  const resetBall = () => {
    const state = gameState.current;
    state.ball.x = CANVAS_WIDTH / 2;
    state.ball.y = CANVAS_HEIGHT / 2;
    state.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 4;
    state.ball.vy = (Math.random() > 0.5 ? 1 : -1) * 5;
  };

  const handleRestart = () => {
    setPlayerScore(0);
    setComputerScore(0);
    setGameOver(false);
    gameState.current.isRunning = true;
    gameState.current.confetti = [];
    resetBall();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let audioCtx: AudioContext | null = null;

    const playHitSound = () => {
      try {
        if (!audioCtx) {
          audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(600, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
      } catch (e) {
        console.error('Audio playback failed', e);
      }
    };

    const playMissSound = () => {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.5);
        gainNode.gain.setValueAtTime(1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.5);
      } catch (e) {}
    };

    const playWinSound = () => {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        [400, 500, 600, 800].forEach((freq, i) => {
          const osc = audioCtx!.createOscillator();
          const gain = audioCtx!.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0, audioCtx!.currentTime);
          gain.gain.setValueAtTime(0.5, audioCtx!.currentTime + i * 0.1);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx!.currentTime + i * 0.1 + 0.5);
          osc.connect(gain);
          gain.connect(audioCtx!.destination);
          osc.start(audioCtx!.currentTime + i * 0.1);
          osc.stop(audioCtx!.currentTime + i * 0.1 + 0.5);
        });
      } catch (e) {}
    };

    const createConfetti = () => {
      const state = gameState.current;
      state.confetti = [];
      for (let i = 0; i < 100; i++) {
        state.confetti.push({
          x: Math.random() * CANVAS_WIDTH,
          y: Math.random() * CANVAS_HEIGHT - CANVAS_HEIGHT, // start above
          size: Math.random() * 10 + 5,
          color: ['#fca5a5', '#60a5fa', '#fcd34d', '#34d399', '#a78bfa'][Math.floor(Math.random() * 5)],
          vy: Math.random() * 3 + 2,
          vx: Math.random() * 2 - 1,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: Math.random() * 0.2 - 0.1
        });
      }
    };

    const drawField = () => {
      // Grass background
      ctx.fillStyle = '#4CAF50';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Lines
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;

      // Center line
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_HEIGHT / 2);
      ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT / 2);
      ctx.stroke();

      // Center circle
      ctx.beginPath();
      ctx.arc(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, 50, 0, Math.PI * 2);
      ctx.stroke();

      // Top penalty area
      ctx.strokeRect(CANVAS_WIDTH / 2 - 100, 0, 200, 100);
      
      // Bottom penalty area
      ctx.strokeRect(CANVAS_WIDTH / 2 - 100, CANVAS_HEIGHT - 100, 200, 100);
    };

    const drawMascot = (x: number, y: number, w: number, h: number, teamColor: string, skinColor: string, facingDown: boolean) => {
      ctx.save();
      // Add a drop shadow for depth
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      
      ctx.translate(x + w / 2, y + h / 2);
      
      if (facingDown) {
        ctx.rotate(Math.PI);
      }
      
      const scale = w / 60;
      ctx.scale(scale, scale);

      // Jersey (Shoulders)
      ctx.fillStyle = teamColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Hands (gloves)
      ctx.fillStyle = '#ffffff'; // White gloves
      ctx.beginPath();
      ctx.arc(-22, -10, 8, 0, Math.PI * 2);
      ctx.arc(22, -10, 8, 0, Math.PI * 2);
      ctx.fill();

      // Clear shadow for internal elements
      ctx.shadowColor = 'transparent';

      // Helmet Base
      ctx.fillStyle = teamColor === '#3b82f6' ? '#fcd34d' : '#1f2937'; // Gold for player, dark gray for computer
      ctx.beginPath();
      ctx.arc(0, 4, 15, 0, Math.PI * 2);
      ctx.fill();

      // Helmet Stripe
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -11, 6, 30);

      // Face area (skin)
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(0, -6, 12, Math.PI * 1.1, Math.PI * 1.9);
      ctx.fill();

      // Angry Eyes (V shape)
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -10);
      ctx.lineTo(-3, -8);
      ctx.moveTo(7, -10);
      ctx.lineTo(3, -8);
      ctx.stroke();

      // Face mask / Grille
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 2.5;
      
      // Curved guard
      ctx.beginPath();
      ctx.arc(0, -5, 14, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      
      // Vertical bars
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.lineTo(-5, -18);
      ctx.moveTo(5, -6);
      ctx.lineTo(5, -18);
      ctx.stroke();

      ctx.restore();
    };

    const drawCircle = (x: number, y: number, r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      
      // Ball outline
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    const update = () => {
      const state = gameState.current;

      // Update confetti
      state.confetti.forEach(c => {
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.rotSpeed;
      });

      if (!state.isRunning) return;

      const { ball, player, computer } = state;

      // Move ball
      ball.x += ball.vx;
      ball.y += ball.vy;

      // Wall collisions (Left and Right)
      if (ball.x - BALL_RADIUS < 0 || ball.x + BALL_RADIUS > CANVAS_WIDTH) {
        ball.vx = -ball.vx;
        ball.x = Math.max(BALL_RADIUS, Math.min(CANVAS_WIDTH - BALL_RADIUS, ball.x));
        playHitSound();
      }

      // Computer AI (Follow the ball)
      const computerSpeed = 3.5;
      const computerCenter = computer.x + PADDLE_WIDTH / 2;
      if (computerCenter < ball.x - 10) {
        computer.x += computerSpeed;
      } else if (computerCenter > ball.x + 10) {
        computer.x -= computerSpeed;
      }
      
      computer.x = Math.max(0, Math.min(CANVAS_WIDTH - PADDLE_WIDTH, computer.x));

      // Paddle collisions
      // Player (Bottom)
      if (
        ball.y + BALL_RADIUS > player.y &&
        ball.y - BALL_RADIUS < player.y + PADDLE_HEIGHT &&
        ball.x > player.x &&
        ball.x < player.x + PADDLE_WIDTH
      ) {
        ball.vy = -Math.abs(ball.vy);
        const hitPoint = ball.x - (player.x + PADDLE_WIDTH / 2);
        ball.vx = hitPoint * 0.15;
        playHitSound();
      }

      // Computer (Top)
      if (
        ball.y - BALL_RADIUS < computer.y + PADDLE_HEIGHT &&
        ball.y + BALL_RADIUS > computer.y &&
        ball.x > computer.x &&
        ball.x < computer.x + PADDLE_WIDTH
      ) {
        ball.vy = Math.abs(ball.vy);
        const hitPoint = ball.x - (computer.x + PADDLE_WIDTH / 2);
        ball.vx = hitPoint * 0.15;
        playHitSound();
      }

      // Scoring
      if (ball.y < 0) {
        playMissSound();
        setPlayerScore((prev) => {
          const newScore = prev + 1;
          if (newScore >= 5) {
            state.isRunning = false;
            setTimeout(() => setGameOver(true), 0);
            createConfetti();
            playWinSound();
          }
          return newScore;
        });
        resetBall();
      } else if (ball.y > CANVAS_HEIGHT) {
        playMissSound();
        setComputerScore((prev) => {
          const newScore = prev + 1;
          if (newScore >= 5) {
            state.isRunning = false;
            setTimeout(() => setGameOver(true), 0);
            createConfetti();
            playWinSound();
          }
          return newScore;
        });
        resetBall();
      }
    };

    const draw = () => {
      const state = gameState.current;
      drawField();
      
      // Draw players as custom mascots
      // Player is at the bottom, facing UP (facingDown = false)
      drawMascot(state.player.x, state.player.y, PADDLE_WIDTH, PADDLE_HEIGHT, '#3b82f6', '#fca5a5', false); 
      // Computer is at the top, facing DOWN (facingDown = true)
      drawMascot(state.computer.x, state.computer.y, PADDLE_WIDTH, PADDLE_HEIGHT, '#ef4444', '#fcd34d', true); 
      
      // Draw ball
      drawCircle(state.ball.x, state.ball.y, BALL_RADIUS, '#ffffff');

      // Draw confetti on separate canvas
      const cCanvas = confettiCanvasRef.current;
      if (cCanvas) {
        const cCtx = cCanvas.getContext('2d');
        if (cCtx) {
          cCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          state.confetti.forEach(c => {
            cCtx.save();
            cCtx.translate(c.x, c.y);
            cCtx.rotate(c.rot);
            cCtx.fillStyle = c.color;
            cCtx.fillRect(-c.size/2, -c.size/2, c.size, c.size);
            cCtx.restore();
          });
        }
      }
    };

    const loop = () => {
      update();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (audioCtx) {
        audioCtx.close();
      }
    };
  }, []);

  // Event Listeners for Player Movement
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      let mouseX = (e.clientX - rect.left) * scaleX;
      
      let newPlayerX = mouseX - PADDLE_WIDTH / 2;
      newPlayerX = Math.max(0, Math.min(CANVAS_WIDTH - PADDLE_WIDTH, newPlayerX));
      
      gameState.current.player.x = newPlayerX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!canvasRef.current || !e.touches.length) return;
      // Prevent default scrolling when playing
      e.preventDefault(); 
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      let touchX = (e.touches[0].clientX - rect.left) * scaleX;
      
      let newPlayerX = touchX - PADDLE_WIDTH / 2;
      newPlayerX = Math.max(0, Math.min(CANVAS_WIDTH - PADDLE_WIDTH, newPlayerX));
      
      gameState.current.player.x = newPlayerX;
    };

    window.addEventListener('mousemove', handleMouseMove);
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (canvas) {
        canvas.removeEventListener('touchmove', handleTouchMove);
      }
    };
  }, []);

  return (
    <div className="flex relative flex-col justify-center items-center min-h-screen gap-4 bg-gray-900 overflow-hidden">
      
      <div className="flex flex-col items-center w-full max-w-[400px]">
        {/* Scoreboard */}
        <div className="flex justify-between w-full px-6 py-4 bg-gray-800 rounded-t-xl border-b-4 border-gray-700">
          <div className="flex flex-col items-center">
            <span className="text-red-400 font-bold uppercase tracking-wider text-sm">Computer</span>
            <span className="text-4xl font-mono text-white font-bold">{computerScore}</span>
          </div>
          <div className="flex flex-col items-center justify-center">
            <span className="text-gray-500 font-bold">VS</span>
            <span className="text-xs text-gray-400 mt-1">First to 5 wins</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-blue-400 font-bold uppercase tracking-wider text-sm">You</span>
            <span className="text-4xl font-mono text-white font-bold">{playerScore}</span>
          </div>
        </div>

        {/* Game Canvas Container */}
        <div className="relative w-full aspect-[2/3] bg-gray-800 shadow-2xl rounded-b-xl overflow-hidden ring-4 ring-gray-800">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="w-full h-full block cursor-none"
            style={{ touchAction: 'none' }}
          />

          {/* Game Over Overlay */}
          {gameOver && (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center backdrop-blur-sm z-10">
              <h2 className="text-4xl font-bold mb-2 text-white">
                {playerScore >= 5 ? '🎉 You Win!' : '💻 Computer Wins'}
              </h2>
              <p className="text-gray-300 mb-6">
                Final Score: {playerScore} - {computerScore}
              </p>
              <button
                onClick={handleRestart}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-full shadow-lg transform transition active:scale-95"
              >
                Play Again
              </button>
            </div>
          )}
          
          {/* Confetti Canvas */}
          <canvas
            ref={confettiCanvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
          />
        </div>
      </div>
      
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<App />);
}
