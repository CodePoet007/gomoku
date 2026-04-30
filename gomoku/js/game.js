/**
 * @file game.js
 * @description 游戏主逻辑 - 控制游戏流程和用户交互
 */

/**
 * 游戏主类
 */
class Game {
    /**
     * 构造函数
     */
    constructor() {
        this.canvas = document.getElementById('gameBoard');
        this.board = null;
        this.currentPlayer = 1; // 1: 黑, 2: 白
        this.history = [];
        this.gameOver = false;
        // 存储事件监听器引用，用于销毁时移除
        this.eventListeners = [];
        // 悬停节流
        this.lastHoverTime = 0;
        this.hoverThrottleDelay = 16; // ~60fps

        this.init();
    }

    /**
     * 初始化游戏
     */
    init() {
        this.setupCanvas();
        this.board = new Board(this.canvas);
        if (typeof GameEffects !== 'undefined') {
            this.effects = new GameEffects(this.board);
        }
        this.bindEvents();
        this.updatePlayerDisplay();
    }

    /**
     * 设置画布尺寸
     */
    setupCanvas() {
        const container = this.canvas.parentElement;
        const padding = this.board ? this.board.padding * 2 : 48;
        const maxSize = Math.min(container.clientWidth - padding, 560);
        const size = Math.max(320, maxSize);

        this.canvas.width = size;
        this.canvas.height = size;

        // 重新计算格子大小
        if (this.board) {
            this.board.cellSize = (size - this.board.padding * 2) / (Board.BOARD_SIZE - 1);
            this.board.draw();
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 棋盘点击
        this.addEvent(this.canvas, 'click', (e) => this.handleClick(e));

        // 悬停效果
        this.addEvent(this.canvas, 'mousemove', (e) => this.handleHover(e));
        this.addEvent(this.canvas, 'mouseleave', () => this.handleMouseLeave());

        // 触摸事件支持
        this.addEvent(this.canvas, 'touchstart', (e) => this.handleTouchStart(e), { passive: false });
        this.addEvent(this.canvas, 'touchmove', (e) => this.handleTouchMove(e), { passive: false });
        this.addEvent(this.canvas, 'touchend', (e) => this.handleTouchEnd(e));

        // 重新开始
        this.addEvent(document.getElementById('restartBtn'), 'click', () => this.restart());

        // 悔棋
        this.addEvent(document.getElementById('undoBtn'), 'click', () => this.undo());

        // 窗口大小改变
        this.addEvent(window, 'resize', () => {
            this.setupCanvas();
        });
    }

    /**
     * 添加事件监听器并记录引用
     * @param {EventTarget} target - 事件目标
     * @param {string} type - 事件类型
     * @param {Function} handler - 处理函数
     * @param {Object} options - 事件选项
     */
    addEvent(target, type, handler, options = {}) {
        target.addEventListener(type, handler, options);
        this.eventListeners.push({ target, type, handler, options });
    }

    /**
     * 销毁游戏实例，移除所有事件监听器
     */
    destroy() {
        this.eventListeners.forEach(({ target, type, handler, options }) => {
            target.removeEventListener(type, handler, options);
        });
        this.eventListeners = [];
    }

    /**
     * 处理点击事件
     * @param {MouseEvent} e - 鼠标事件
     */
    handleClick(e) {
        if (this.gameOver) return;

        const pos = this.getCanvasPosition(e);
        if (!pos) return;

        if (this.board.placeStone(pos.x, pos.y, this.currentPlayer)) {
            // 触发音效与动画
            if (this.effects) {
                this.effects.playPlaceSound();
                this.effects.addRipple(pos.x, pos.y, this.currentPlayer);
            }

            // 记录历史
            this.history.push({
                x: pos.x,
                y: pos.y,
                player: this.currentPlayer
            });

            // 更新历史记录显示
            this.updateHistoryDisplay();

            // 检查胜利
            const winLine = this.board.checkWin(pos.x, pos.y, this.currentPlayer);
            if (winLine) {
                this.gameOver = true;
                this.board.highlightWinLine(winLine); // 设置获胜线以便绘图
                if (this.effects) {
                    this.effects.playWinSound();
                    this.effects.addWinExplosion(winLine);
                }
                this.showWinner(this.currentPlayer);
                return;
            }

            // 检查平局
            if (this.board.isDraw()) {
                this.gameOver = true;
                this.showDraw();
                return;
            }

            // 切换玩家
            this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
            this.updatePlayerDisplay();
        }
    }

    /**
     * 处理鼠标悬停
     * @param {MouseEvent} e - 鼠标事件
     */
    handleHover(e) {
        if (this.gameOver) return;

        // 节流处理
        const now = Date.now();
        if (now - this.lastHoverTime < this.hoverThrottleDelay) return;
        this.lastHoverTime = now;

        const pos = this.getCanvasPosition(e);
        if (pos && this.board?.grid?.[pos.x]?.[pos.y] === 0) {
            this.canvas.style.cursor = 'pointer';
            this.drawHoverPreview(pos.x, pos.y);
        } else {
            this.canvas.style.cursor = this.gameOver ? 'not-allowed' : 'default';
        }
    }

    /**
     * 处理触摸开始
     * @param {TouchEvent} e - 触摸事件
     */
    handleTouchStart(e) {
        e.preventDefault();
        if (this.gameOver) return;

        const touch = e.touches[0];
        if (!touch) return;
        const pos = this.getTouchPosition(touch);
        if (pos && this.board?.grid?.[pos.x]?.[pos.y] === 0) {
            this.touchStartPos = pos;
            this.drawHoverPreview(pos.x, pos.y);
        }
    }

    /**
     * 处理触摸移动
     * @param {TouchEvent} e - 触摸事件
     */
    handleTouchMove(e) {
        e.preventDefault();
        if (this.gameOver) return;

        const touch = e.touches[0];
        if (!touch) return;
        const pos = this.getTouchPosition(touch);
        if (pos) {
            if (this.board?.grid?.[pos.x]?.[pos.y] === 0) {
                this.drawHoverPreview(pos.x, pos.y);
            } else {
                this.board.draw();
            }
        }
    }

    /**
     * 处理触摸结束
     * @param {TouchEvent} e - 触摸事件
     */
    handleTouchEnd(e) {
        if (this.gameOver) return;

        if (this.touchStartPos) {
            const pos = this.touchStartPos;
            this.touchStartPos = null;
            // 模拟点击
            if (e.changedTouches && e.changedTouches.length > 0) {
                const touch = e.changedTouches[0];
                this.handleClick({ clientX: touch.clientX, clientY: touch.clientY });
            }
        }
        this.board.draw();
    }

    /**
     * 获取触摸位置对应的画布坐标
     * @param {Touch} touch - 触摸点
     * @returns {Object|null} 棋盘坐标
     */
    getTouchPosition(touch) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const px = (touch.clientX - rect.left) * scaleX;
        const py = (touch.clientY - rect.top) * scaleY;

        return this.board.getPosition(px, py);
    }

    /**
     * 鼠标离开画布
     */
    handleMouseLeave() {
        this.board.draw();
    }

    /**
     * 绘制悬停预览
     * @param {number} x - 横坐标
     * @param {number} y - 纵坐标
     */
    drawHoverPreview(x, y) {
        this.board.draw();

        const ctx = this.board.ctx;
        const cx = this.board.padding + x * this.board.cellSize;
        const cy = this.board.padding + y * this.board.cellSize;
        const radius = this.board.cellSize * 0.42;

        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);

        if (this.currentPlayer === 1) {
            ctx.fillStyle = '#333333';
            ctx.fill();
        } else {
            ctx.fillStyle = '#e0e0e0';
            ctx.fill();
            ctx.strokeStyle = '#999999';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.restore();
    }

    /**
     * 获取画布坐标
     * @param {MouseEvent} e - 鼠标事件
     * @returns {Object|null} 棋盘坐标
     */
    getCanvasPosition(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const px = (e.clientX - rect.left) * scaleX;
        const py = (e.clientY - rect.top) * scaleY;

        return this.board.getPosition(px, py);
    }

    /**
     * 更新玩家显示
     */
    updatePlayerDisplay() {
        const indicator = document.querySelector('.player-indicator');
        const text = document.getElementById('currentPlayer');

        indicator.className = 'player-indicator ' + (this.currentPlayer === 1 ? 'black' : 'white');
        text.textContent = this.currentPlayer === 1 ? '黑棋' : '白棋';
    }

    /**
     * 更新历史记录显示
     */
    updateHistoryDisplay() {
        const list = document.getElementById('historyList');
        if (!list) return;

        const lastMove = this.history[this.history.length - 1];
        const playerName = lastMove.player === 1 ? '黑' : '白';
        const col = String.fromCharCode(65 + lastMove.x); // A-O
        const row = Board.BOARD_SIZE - lastMove.y;

        const item = document.createElement('div');
        item.className = 'history-item';

        const moveNumber = document.createElement('span');
        moveNumber.className = 'move-number';
        moveNumber.textContent = `#${this.history.length}`;

        const moveInfo = document.createElement('span');
        moveInfo.textContent = `${playerName} ${col}${row}`;

        item.appendChild(moveNumber);
        item.appendChild(moveInfo);

        list.appendChild(item);
        list.scrollTop = list.scrollHeight;
    }

    /**
     * 显示获胜者
     * @param {number} player - 获胜玩家
     */
    showWinner(player) {
        const winner = player === 1 ? '黑棋' : '白棋';
        const status = document.getElementById('gameStatus');
        status.textContent = `${winner}获胜!`;
        status.classList.add('winner');

        this.canvas.classList.add('disabled');

        // 显示模态框
        setTimeout(() => {
            this.showModal(
                `${winner}获胜!`,
                `恭喜${winner}取得胜利！`,
                true
            );
        }, 300);
    }

    /**
     * 显示平局
     */
    showDraw() {
        const status = document.getElementById('gameStatus');
        status.textContent = '平局!';
        status.classList.add('winner');

        this.canvas.classList.add('disabled');

        setTimeout(() => {
            this.showModal('平局!', '棋盘已满，双方平局！', true);
        }, 300);
    }

    /**
     * 显示模态框
     * @param {string} title - 标题
     * @param {string} message - 消息
     * @param {boolean} showRestart - 是否显示重新开始按钮
     */
    showModal(title, message, showRestart = false) {
        // 移除已存在的模态框
        const existing = document.querySelector('.modal-overlay');
        if (existing) existing.remove();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';

        const content = document.createElement('div');
        content.className = 'modal-content';

        const titleEl = document.createElement('h2');
        titleEl.textContent = title;

        const messageEl = document.createElement('p');
        messageEl.textContent = message;

        const buttons = document.createElement('div');
        buttons.className = 'modal-buttons';

        if (showRestart) {
            const restartBtn = document.createElement('button');
            restartBtn.className = 'btn btn-primary';
            restartBtn.id = 'modalRestart';
            restartBtn.textContent = '再来一局';
            restartBtn.addEventListener('click', () => {
                modal.remove();
                this.restart();
            });
            buttons.appendChild(restartBtn);
        }

        const closeBtn = document.createElement('button');
        closeBtn.className = 'btn btn-outline';
        closeBtn.id = 'modalClose';
        closeBtn.textContent = '关闭';
        closeBtn.addEventListener('click', () => modal.remove());
        buttons.appendChild(closeBtn);

        content.appendChild(titleEl);
        content.appendChild(messageEl);
        content.appendChild(buttons);
        modal.appendChild(content);

        document.body.appendChild(modal);

        // 点击背景关闭
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }

    /**
     * 重新开始游戏
     */
    restart() {
        this.board.init();
        this.currentPlayer = 1;
        this.history = [];
        this.gameOver = false;

        const status = document.getElementById('gameStatus');
        if (status) {
            status.textContent = '';
            status.classList.remove('winner');
        }
        const historyList = document.getElementById('historyList');
        if (historyList) {
            historyList.textContent = '';
        }

        this.canvas.classList.remove('disabled');
        this.updatePlayerDisplay();
    }

    /**
     * 悔棋
     */
    undo() {
        if (this.history.length === 0 || this.gameOver) return;

        const lastMove = this.history.pop();
        
        // 播放悔棋音效
        if (this.effects) {
            this.effects.playUndoSound();
        }
        
        this.board.removeStone(lastMove.x, lastMove.y);
        this.currentPlayer = lastMove.player;

        // 更新最后一步标记
        if (this.history.length > 0) {
            const prevMove = this.history[this.history.length - 1];
            this.board.setLastMove(prevMove.x, prevMove.y);
        }

        // 更新历史记录显示
        const list = document.getElementById('historyList');
        if (list && list.lastChild) {
            list.removeChild(list.lastChild);
        }

        this.updatePlayerDisplay();
    }
}

// 页面加载完成后初始化游戏
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new Game();
    });
} else {
    new Game();
}
