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
        this.winLine = null;

        this.init();
    }

    /**
     * 初始化游戏
     */
    init() {
        this.setupCanvas();
        this.board = new Board(this.canvas);
        this.bindEvents();
        this.updatePlayerDisplay();
    }

    /**
     * 设置画布尺寸
     */
    setupCanvas() {
        const container = this.canvas.parentElement;
        const maxSize = Math.min(container.clientWidth - 48, 560);
        const size = Math.max(320, maxSize);

        this.canvas.width = size;
        this.canvas.height = size;

        // 重新计算格子大小
        if (this.board) {
            this.board.cellSize = (size - 48) / 14;
            this.board.padding = 24;
            this.board.draw();
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 棋盘点击
        this.canvas.addEventListener('click', (e) => this.handleClick(e));

        // 悬停效果
        this.canvas.addEventListener('mousemove', (e) => this.handleHover(e));
        this.canvas.addEventListener('mouseleave', () => this.handleMouseLeave());

        // 重新开始
        document.getElementById('restartBtn').addEventListener('click', () => this.restart());

        // 悔棋
        document.getElementById('undoBtn').addEventListener('click', () => this.undo());

        // 窗口大小改变
        window.addEventListener('resize', () => {
            this.setupCanvas();
        });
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
                this.winLine = winLine;
                this.board.highlightWinLine(winLine);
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

        const pos = this.getCanvasPosition(e);
        if (pos && this.board.grid[pos.x][pos.y] === 0) {
            this.canvas.style.cursor = 'pointer';
            this.drawHoverPreview(pos.x, pos.y);
        } else {
            this.canvas.style.cursor = this.gameOver ? 'not-allowed' : 'default';
        }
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
        } else {
            ctx.fillStyle = '#e0e0e0';
            ctx.strokeStyle = '#999999';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.fill();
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
        const row = 15 - lastMove.y;

        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <span class="move-number">#${this.history.length}</span>
            <span>${playerName} ${col}${row}</span>
        `;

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
        modal.innerHTML = `
            <div class="modal-content">
                <h2>${title}</h2>
                <p>${message}</p>
                <div class="modal-buttons">
                    ${showRestart ? '<button class="btn btn-primary" id="modalRestart">再来一局</button>' : ''}
                    <button class="btn btn-outline" id="modalClose">关闭</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定事件
        modal.querySelector('#modalClose').addEventListener('click', () => modal.remove());
        if (showRestart) {
            modal.querySelector('#modalRestart').addEventListener('click', () => {
                modal.remove();
                this.restart();
            });
        }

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
        this.winLine = null;

        document.getElementById('gameStatus').textContent = '';
        document.getElementById('gameStatus').classList.remove('winner');
        document.getElementById('historyList').innerHTML = '';

        this.canvas.classList.remove('disabled');
        this.updatePlayerDisplay();
    }

    /**
     * 悔棋
     */
    undo() {
        if (this.history.length === 0 || this.gameOver) return;

        const lastMove = this.history.pop();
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
document.addEventListener('DOMContentLoaded', () => {
    new Game();
});
