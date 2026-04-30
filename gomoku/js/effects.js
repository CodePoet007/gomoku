/**
 * @file effects.js
 * @description 游戏特效类 - 提供WebAudio音效合成与Canvas动画
 */

class GameEffects {
    constructor(board) {
        this.board = board;
        this.canvas = board.canvas;
        this.ctx = board.ctx;
        
        // 动画属性
        this.particles = [];
        this.ripples = [];
        this.isAnimating = false;
        
        // 音量与上下文
        this.audioCtx = null;
        this.soundEnabled = true;
    }

    /**
     * 懒加载音频上下文，绕过浏览器对于自动播放的限制
     */
    initAudio() {
        if (!this.audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /**
     * 播放单音调
     */
    playTone(freq, type, duration, vol = 0.1) {
        if (!this.soundEnabled) return;
        this.initAudio();
        
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
        
        gain.gain.setValueAtTime(vol, this.audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        
        osc.start();
        osc.stop(this.audioCtx.currentTime + duration);
    }

    /**
     * 落子音效 (清脆敲击声)
     */
    playPlaceSound() {
        this.playTone(600, 'sine', 0.1, 0.15); // 轻快高音
        setTimeout(() => this.playTone(300, 'triangle', 0.15, 0.2), 20); // 沉厚底音
    }

    /**
     * 获胜音效 (胜利琶音)
     */
    playWinSound() {
        const chord = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        chord.forEach((freq, i) => {
            setTimeout(() => {
                this.playTone(freq, 'sine', i === 3 ? 0.8 : 0.2, 0.2);
            }, i * 120);
        });
    }

    /**
     * 悔棋音效 (下沉滑音)
     */
    playUndoSound() {
        this.playTone(300, 'triangle', 0.15, 0.1);
        setTimeout(() => this.playTone(200, 'triangle', 0.2, 0.15), 80);
    }

    /**
     * 在落子处触发水波纹涟漪
     * @param {number} x 棋盘x坐标
     * @param {number} y 棋盘y坐标
     * @param {number} player 玩家
     */
    addRipple(x, y, player) {
        const cx = this.board.padding + x * this.board.cellSize;
        const cy = this.board.padding + y * this.board.cellSize;
        
        // 涟漪颜色对应玩家
        const rColor = player === 1 ? '10,10,10' : '230,230,230';
        
        this.ripples.push({
            cx, cy,
            radius: this.board.cellSize * 0.4,
            maxRadius: this.board.cellSize * 1.5,
            alpha: 1,
            colorRGB: rColor
        });
        
        this.startAnimation();
    }

    /**
     * 触发礼花爆炸特效（沿着获胜的线）
     * @param {Array} line 获胜五子坐标数组
     */
    addWinExplosion(line) {
        line.forEach(({ x, y }, index) => {
            setTimeout(() => {
                const cx = this.board.padding + x * this.board.cellSize;
                const cy = this.board.padding + y * this.board.cellSize;
                
                // 生存多个粒子
                for (let i = 0; i < 20; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = Math.random() * 6 + 1;
                    this.particles.push({
                        cx, cy,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed - 2, // 模拟向上炸开
                        life: 1, // 生命值 1 到 0
                        decay: Math.random() * 0.02 + 0.015,
                        size: Math.random() * 3 + 2,
                        // 随机金色、橘色、红色系的礼花粒子
                        colorRGB: `255, ${Math.floor(Math.random() * 150 + 50)}, 0`
                    });
                }
                this.startAnimation();
                
                // 播爆破小声效
                if(index % 2 === 0) this.playTone(150 + Math.random()*100, 'square', 0.2, 0.1);
            }, index * 100); // 依次爆炸
        });
    }

    /**
     * 启动动画轮询帧
     */
    startAnimation() {
        if (!this.isAnimating) {
            this.isAnimating = true;
            this.animate();
        }
    }

    /**
     * 动画渲染循环
     */
    animate() {
        // 如果两者都渲染完毕，结束轮询
        if (this.particles.length === 0 && this.ripples.length === 0) {
            this.isAnimating = false;
            // 补全最后一帧基础界面的渲染
            this.board.draw(); 
            return;
        }

        // --- 1. 画基础棋盘 ---
        this.board.draw(); 

        const ctx = this.ctx;
        ctx.save();

        // --- 2. 更新并绘制涟漪 ---
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const r = this.ripples[i];
            r.radius += 2.5;         // 扩散速度
            r.alpha -= 0.05;         // 褪色速度
            
            if (r.alpha <= 0) {
                this.ripples.splice(i, 1);
                continue;
            }
            
            ctx.beginPath();
            ctx.arc(r.cx, r.cy, r.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${r.colorRGB}, ${r.alpha})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
        }

        // --- 3. 更新并绘制粒子爆炸 ---
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.cx += p.vx;
            p.cy += p.vy;
            p.vy += 0.2; // 添加重力下坠
            p.life -= p.decay;
            p.size *= 0.95; // 粒子逐渐缩小
            
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            
            // 发光粒子
            ctx.beginPath();
            ctx.arc(p.cx, p.cy, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.colorRGB}, ${Math.max(0, p.life)})`;
            ctx.shadowColor = `rgba(${p.colorRGB}, ${Math.max(0, p.life)})`;
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.shadowBlur = 0; // 重置阴影以免卡顿
        }

        ctx.restore();

        // 请求下一帧
        requestAnimationFrame(() => this.animate());
    }
}
