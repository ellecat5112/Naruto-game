import { Game } from './engine/Game';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const game = new Game(canvas);
game.start();
// Handy for debugging from the browser console.
(window as unknown as { game: Game }).game = game;
