// ==========================================
// 1. CONFIGURACIÓN E INICIALIZACIÓN
// ==========================================
var board = null;
var game = new Chess();
var stockfish = null;
var isEngineReady = false;

// Definimos el sonido (usando un enlace de Wikimedia estable)
var moveSound = new Audio('https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_move.ogg');
moveSound.preload = 'auto'; // Pre-carga el audio para que no tarde en sonar

// ==========================================
// 2. FUNCIÓN DE HISTORIAL DE JUGADAS
// ==========================================
function updateHistory() {
    var history = game.history();
    var historyHTML = '';
    for (var i = 0; i < history.length; i += 2) {
        historyHTML += ((i/2) + 1) + '. ' + history[i] + (history[i+1] ? ' ' + history[i+1] : '') + '<br>';
    }
    $('#move-history').html(historyHTML);
    
    // Auto-scroll al final del historial
    var container = $('.history-column');
    if (container.length) {
        container.scrollTop(container.prop("scrollHeight"));
    }
}

// ==========================================
// 3. MOTOR STOCKFISH (IA PROFESIONAL)
// ==========================================
async function initStockfish() {
    try {
        var response = await fetch('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.0/stockfish.js');
        var script = await response.text();
        var blob = new Blob([script], {type: 'application/javascript'});
        stockfish = new Worker(window.URL.createObjectURL(blob));

        stockfish.onmessage = function(event) {
            var msg = event.data;
            if (msg.startsWith('bestmove')) {
                var bestMove = msg.split(' ')[1];
                game.move({
                    from: bestMove.substring(0, 2),
                    to: bestMove.substring(2, 4),
                    promotion: 'q'
                });

                // REPRODUCE SONIDO CUANDO MUEVE LA IA
                moveSound.play().catch(function(e) { console.log("Audio bloqueado por el navegador"); });
                
                board.position(game.fen());
                updateHistory();
                updateStatus();
            }
        };

        stockfish.postMessage('uci');
        isEngineReady = true;
        $('#status').html("¡Motor Listo!");
    } catch (e) {
        $('#status').html("Error al cargar motor.");
    }
}

initStockfish();

function makeEngineMove() {
    if (!isEngineReady || game.game_over()) return;

    var level = parseInt($('#difficulty').val());
    
    // Configura el nivel de habilidad real (0 a 20)
    stockfish.postMessage('setoption name Skill Level value ' + level);
    stockfish.postMessage('position fen ' + game.fen());
    
    // Tiempo de pensamiento basado en nivel
    var thinkTime = (level === 0) ? 50 : level * 50;
    stockfish.postMessage('go movetime ' + thinkTime);
}

// ==========================================
// 4. EVENTOS Y BOTONES
// ==========================================
$('#resetBtn').on('click', function() {
    game.reset();
    board.start();
    $('#move-history').html('');
    updateStatus();
});

function onDrop (source, target) {
    var move = game.move({ from: source, to: target, promotion: 'q' });
    
    if (move === null) return 'snapback';
    
    // REPRODUCE SONIDO CUANDO MUEVES TÚ
    moveSound.play().catch(function(e) { console.log("Audio bloqueado por el navegador"); });
    
    updateHistory();
    updateStatus();
    window.setTimeout(makeEngineMove, 250);
}

function updateStatus () {
    var status = game.turn() === 'b' ? 'IA pensando...' : 'Tu turno';
    if (game.in_checkmate()) status = '¡Jaque Mate!';
    if (game.in_draw()) status = 'Tablas (Empate)';
    $('#status').html(status);
}

// ==========================================
// 5. INICIO DEL TABLERO
// ==========================================
board = Chessboard('myBoard', {
    draggable: true,
    position: 'start',
    pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png',
    onDrop: onDrop,
    onSnapEnd: function() { board.position(game.fen()) }
});

updateStatus();