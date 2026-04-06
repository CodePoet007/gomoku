/**
 * @file board.js
 * @description 棋盘类 - 负责棋盘绘制和状态管理
 */

/**
 * 棋盘类
 */
class Board {
    // 类常量
    static WIN_COUNT = 5;  // 连珠判定数量
    static BOARD_SIZE = 15; // 棋盘大小

    /**
     * 构造函数
     * @param {HTMLCanvasElement} canvas - 画布元素
     * @param {number} size - 棋盘大小 (默认15x15)
     */
    constructor(canvas, size = Board.BOARD_SIZE) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.size = size;
        this.cellSize = 36;
        this.padding = 24;
        this.grid = [];
        this.lastMove = null; // 最后一步标记
        this.placedCount = 0; // 已放置棋子计数器
        // 预生成木纹纹理参数（避免重绘时闪烁）
        this.woodTextureParams = this.generateWoodTextureParams();

        this.init();
    }

    /**
     * 生成木纹纹理参数
     * @returns {Array} 纹理参数数组
     */
    generateWoodTextureParams() {
        const params = [];
        for (let i = 0; i < 20; i++) {
            params.push({
                lineWidth: Math.random() * 2 + 0.5,
                yRatio: Math.random(), // 使用比例而非固定值
                curve1: Math.random() * 10 - 5,
                curve2: Math.random() * 10 - 5
            });
        }
        return params;
    }

    /**
     * 初始化棋盘
     */
    init() {
        // 初始化棋盘数据
        this.grid = [];
        for (let i = 0; i < this.size; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this.size; j++) {
                this.grid[i][j] = 0; // 0: 空, 1: 黑, 2: 白
            }
        }
        this.lastMove = null;
        this.placedCount = 0;
        this.draw();
    }

    /**
     * 绘制棋盘
     */
    draw() {
        const ctx = this.ctx;
        const size = this.size;
        const cellSize = this.cellSize;
        const padding = this.padding;

        // 清空画布
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 绘制背景
        ctx.fillStyle = '#DEB887';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 添加木纹效果
        this.drawWoodTexture();

        // 绘制网格线
        ctx.strokeStyle = '#8B4513';
        ctx.lineWidth = 1;

        for (let i = 0; i < size; i++) {
            // 横线
            ctx.beginPath();
            ctx.moveTo(padding, padding + i * cellSize);
            ctx.lineTo(padding + (size - 1) * cellSize, padding + i * cellSize);
            ctx.stroke();

            // 竖线
            ctx.beginPath();
            ctx.moveTo(padding + i * cellSize, padding);
            ctx.lineTo(padding + i * cellSize, padding + (size - 1) * cellSize);
            ctx.stroke();
        }

        // 绘制星位（天元和四个角星）
        this.drawStarPoints();

        // 绘制所有棋子
        this.drawStones();

        // 绘制最后一步标记
        if (this.lastMove) {
            this.drawLastMoveMarker(this.lastMove.x, this.lastMove.y);
        }
    }

    /**
     * 绘制木纹纹理
     */
    drawWoodTexture() {
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = 0.1;

        this.woodTextureParams.forEach((param) => {
            ctx.strokeStyle = '#8B4513';
            ctx.lineWidth = param.lineWidth;
            ctx.beginPath();
            const y = param.yRatio * this.canvas.height; // 使用比例计算实际位置
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(
                this.canvas.width * 0.3, y + param.curve1,
                this.canvas.width * 0.7, y + param.curve2,
                this.canvas.width, y
            );
            ctx.stroke();
        });

        ctx.restore();
    }

    /**
     * 绘制星位点
     */
    drawStarPoints() {
        const ctx = this.ctx;
        // 根据棋盘大小动态计算星位
        const center = Math.floor(this.size / 2);
        const corner = Math.floor(this.size / 4);
        const points = [
            [center, center],   // 天元
            [corner, corner], [corner, this.size - 1 - corner],
            [this.size - 1 - corner, corner], [this.size - 1 - corner, this.size - 1 - corner] // 四角星
        ];

        ctx.fillStyle = '#8B4513';
        points.forEach(([x, y]) => {
            ctx.beginPath();
            ctx.arc(
                this.padding + x * this.cellSize,
                this.padding + y * this.cellSize,
                4, 0, Math.PI * 2
            );
            ctx.fill();
        });
    }

    /**
     * 绘制所有棋子
     */
    drawStones() {
        for (let i = 0; i < this.size; i++) {
            for (let j = 0; j < this.size; j++) {
                if (this.grid[i][j] !== 0) {
                    this.drawStone(i, j, this.grid[i][j]);
                }
            }
        }
    }

    /**
     * 绘制单个棋子
     * @param {number} x - 横坐标 (0-14)
     * @param {number} y - 纵坐标 (0-14)
     * @param {number} player - 玩家 (1: 黑, 2: 白)
     */
    drawStone(x, y, player) {
        const ctx = this.ctx;
        const cx = this.padding + x * this.cellSize;
        const cy = this.padding + y * this.cellSize;
        const radius = this.cellSize * 0.42;

        // 绘制阴影
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        // 绘制棋子
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);

        if (player === 1) {
            // 黑棋渐变
            const gradient = ctx.createRadialGradient(
                cx - radius * 0.3, cy - radius * 0.3, 0,
                cx, cy, radius
            );
            gradient.addColorStop(0, '#555555');
            gradient.addColorStop(0.5, '#333333');
            gradient.addColorStop(1, '#1a1a1a');
            ctx.fillStyle = gradient;
        } else {
            // 白棋渐变
            const gradient = ctx.createRadialGradient(
                cx - radius * 0.3, cy - radius * 0.3, 0,
                cx, cy, radius
            );
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.5, '#f0f0f0');
            gradient.addColorStop(1, '#d0d0d0');
            ctx.fillStyle = gradient;
        }

        ctx.fill();
        ctx.restore();
    }

    /**
     * 绘制最后一步标记
     * @param {number} x - 横坐标
     * @param {number} y - 纵坐标
     */
    drawLastMoveMarker(x, y) {
        // 边界检查
        if (x < 0 || x >= this.size || y < 0 || y >= this.size) return;
        const player = this.grid[x]?.[y];
        if (!player) return;

        const ctx = this.ctx;
        const cx = this.padding + x * this.cellSize;
        const cy = this.padding + y * this.cellSize;

        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fillStyle = player === 1 ? '#ff6b6b' : '#e74c3c';
        ctx.fill();
    }

    /**
     * 获取点击位置对应的棋盘坐标
     * @param {number} px - 画布x坐标
     * @param {number} py - 画布y坐标
     * @returns {Object|null} 棋盘坐标 {x, y}
     */
    getPosition(px, py) {
        const x = Math.round((px - this.padding) / this.cellSize);
        const y = Math.round((py - this.padding) / this.cellSize);

        if (x >= 0 && x < this.size && y >= 0 && y < this.size) {
            return { x, y };
        }
        return null;
    }

    /**
     * 放置棋子
     * @param {number} x - 横坐标
     * @param {number} y - 纵坐标
     * @param {number} player - 玩家
     * @returns {boolean} 是否成功
     */
    placeStone(x, y, player) {
        // 边界检查
        if (x < 0 || x >= this.size || y < 0 || y >= this.size) {
            return false;
        }
        if (this.grid[x][y] === 0) {
            this.grid[x][y] = player;
            this.lastMove = { x, y };
            this.placedCount++;
            this.draw();
            return true;
        }
        return false;
    }

    /**
     * 移除棋子（悔棋）
     * @param {number} x - 横坐标
     * @param {number} y - 纵坐标
     */
    removeStone(x, y) {
        // 边界检查
        if (x < 0 || x >= this.size || y < 0 || y >= this.size) return;
        this.grid[x][y] = 0;
        this.placedCount--;
        this.lastMove = null;
        this.draw();
    }

    /**
     * 设置最后一步标记
     * @param {number} x - 横坐标
     * @param {number} y - 纵坐标
     */
    setLastMove(x, y) {
        this.lastMove = { x, y };
        this.draw();
    }

    /**
     * 检查胜利
     * @param {number} x - 最后落子x
     * @param {number} y - 最后落子y
     * @param {number} player - 玩家
     * @returns {Array|null} 获胜的五子坐标数组，无则返回null
     */
    checkWin(x, y, player) {
        const directions = [
            [1, 0],   // 横向
            [0, 1],   // 纵向
            [1, 1],   // 斜向 ↘
            [1, -1]   // 反斜向 ↗
        ];

        for (const [dx, dy] of directions) {
            const line = [{ x, y }];

            // 正向计数
            for (let i = 1; i < Board.WIN_COUNT; i++) {
                const nx = x + dx * i;
                const ny = y + dy * i;
                if (nx >= 0 && nx < this.size && ny >= 0 && ny < this.size && this.grid[nx][ny] === player) {
                    line.push({ x: nx, y: ny });
                } else {
                    break;
                }
            }

            // 反向计数
            for (let i = 1; i < Board.WIN_COUNT; i++) {
                const nx = x - dx * i;
                const ny = y - dy * i;
                if (nx >= 0 && nx < this.size && ny >= 0 && ny < this.size && this.grid[nx][ny] === player) {
                    line.unshift({ x: nx, y: ny });
                } else {
                    break;
                }
            }

            if (line.length >= Board.WIN_COUNT) {
                return line;
            }
        }

        return null;
    }

    /**
     * 高亮显示获胜的五子
     * @param {Array} line - 五子坐标数组
     */
    highlightWinLine(line) {
        const ctx = this.ctx;

        line.forEach(({ x, y }) => {
            const cx = this.padding + x * this.cellSize;
            const cy = this.padding + y * this.cellSize;

            ctx.beginPath();
            ctx.arc(cx, cy, this.cellSize * 0.48, 0, Math.PI * 2);
            ctx.strokeStyle = '#ff6b6b';
            ctx.lineWidth = 3;
            ctx.stroke();
        });
    }

    /**
     * 检查是否平局
     * @returns {boolean} 是否平局
     */
    isDraw() {
        return this.placedCount >= this.size * this.size;
    }
}

// 导出（如果使用模块）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Board;
}
