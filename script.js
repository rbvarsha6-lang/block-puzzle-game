
(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const welcome = $("welcomeScreen");
  const levelsScreen = $("levelsScreen");
  const gameScreen = $("gameScreen");

  const avatar = welcome.querySelector("#avatarPreview");
  const avatarInput = welcome.querySelector("#avatarInput");
  const username = welcome.querySelector("#usernameInput");

  const STORAGE_KEY = "blocksPuzzlePlayerV1";
  const SIZE = 10;
  const TOTAL_LEVELS = 1000;

  // ALL BLOCK SHAPES
  const SHAPES = [
    [[0,0]],
    [[0,0],[0,1]],
    [[0,0],[1,0]],
    [[0,0],[0,1],[0,2]],
    [[0,0],[1,0],[2,0]],
    [[0,0],[0,1],[1,0],[1,1]],
    [[0,0],[1,0],[2,0],[2,1]],
    [[0,0],[0,1],[0,2],[1,1]],
    [[0,0],[1,0],[1,1],[2,1]],
    [[0,1],[1,0],[1,1],[1,2]],
    [[0,0],[0,1],[0,2],[0,3]],
    [[0,0],[1,0],[2,0],[3,0]],
    [[0,0],[0,1],[0,2],[0,3],[0,4]],
    [[0,0],[1,0],[2,0],[3,0],[4,0]],
    [[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]],
    [[0,0],[1,0],[2,0],[2,1],[2,2]]
  ];

  const COLORS = [
    ["#00d9ff","#00eaff"],
    ["#a66bff","#c49aff"],
    ["#ffb84d","#ffd27a"],
    ["#00d99a","#70ffd0"],
    ["#ff5d8f","#ff9fba"],
    ["#4d8dff","#8bb5ff"]
  ];

  let player = loadPlayer();

  let currentLevel = 1;
  let board = [];
  let pieces = [];

  let levelScore = 0;
  let totalScore = 0;
  let targetScore = 200;

  let unlocked = 1;
  let completed = [];
  let badges = [];

  let avatarData = "";
  let drag = null;
  let gameEnded = false;
  let completionTimer = null;

  // MUSIC
  let audioContext = null;
  let masterGain = null;
  let musicTimer = null;
  let musicEnabled = true;
  let musicStep = 0;

  // --------------------------------
  // SAVE AND LOAD
  // --------------------------------

  function loadPlayer() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
    } catch {
      return null;
    }
  }

  function savePlayer() {
    if (!player) return;

    player.unlocked = unlocked;
    player.completed = completed;
    player.totalScore = totalScore;
    player.badges = badges;
    player.avatar = avatarData;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(player)
    );
  }

  function readProgress() {
    unlocked = Math.max(
      1,
      Math.min(TOTAL_LEVELS, Number(player?.unlocked) || 1)
    );

    completed = Array.isArray(player?.completed)
      ? player.completed
      : [];

    totalScore = Number(player?.totalScore) || 0;

    badges = Array.isArray(player?.badges)
      ? player.badges
      : [];

    avatarData = player?.avatar || "";
  }

  // --------------------------------
  // SCREEN CONTROL
  // --------------------------------

  function showScreen(id) {
    [
      welcome,
      levelsScreen,
      gameScreen,
      $("profileScreen")
    ].forEach(screen => {
      if (screen) screen.classList.add("hidden");
    });

    $(id).classList.remove("hidden");
  }

  function setMessage(text) {
    $("message").textContent = text;
  }

  // --------------------------------
  // WELCOME / PLAY
  // --------------------------------

  $("playBtn").addEventListener("click", () => {
  const name = username.value.trim();

  if (name.length < 2) {
    $("loginMessage").textContent =
      "Please enter a username with at least 2 characters.";
    username.focus();
    return;
  }

  player = player || {
    unlocked: 1,
    completed: [],
    totalScore: 0,
    badges: []
  };

  player.name = name.slice(0, 20);
  player.avatar = avatarData || "";

  savePlayer();
  startMusic();
  enterLevels();
});

  // --------------------------------
  // PROFILE PICTURE
  // --------------------------------

  avatarInput.addEventListener("change", () => {
    const file = avatarInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      $("loginMessage").textContent =
        "Choose an image file.";

      avatarInput.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      $("loginMessage").textContent =
        "Image must be smaller than 2 MB.";

      avatarInput.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      avatarData = reader.result;
      avatar.src = avatarData;

      if (player) {
        player.avatar = avatarData;
        savePlayer();
      }

      $("loginMessage").textContent =
        "Profile picture selected!";
    };

    reader.readAsDataURL(file);
  });

  // --------------------------------
  // LEVEL SELECTION
  // --------------------------------

  function enterLevels() {
    hideOverlay();
    readProgress();

    $("playerName").textContent = player.name;
    $("playerDetails").textContent = "Player";

    $("smallAvatar").src =
      avatarData ||
      "https://placehold.co/60x60/18213c/00eaff?text=P";

    $("unlockedCount").textContent = unlocked;
    $("menuTotalScore").textContent = totalScore;

    renderBadges();
    renderLevels();

    showScreen("levelsScreen");
  }

  // --------------------------------
  // SIGN OUT
  // --------------------------------

  $("signOutBtn").addEventListener("click", () => {
    stopMusic();

    player = null;
    avatarData = "";

    username.value = "";

    avatar.src =
      "https://placehold.co/120x120/18213c/00eaff?text=PLAYER";

    localStorage.removeItem(STORAGE_KEY);

    $("loginMessage").textContent = "";

    showScreen("welcomeScreen");
  });

  // --------------------------------
  // ACHIEVEMENTS
  // --------------------------------

  function renderBadges() {
    const box = $("badgeCollection");
    box.innerHTML = "";

    if (badges.length === 0) {
      box.innerHTML =
        '<span class="no-badges">Complete levels to earn achievements.</span>';

      return;
    }

    badges.forEach(badge => {
      const el = document.createElement("div");

      el.className = "achievement-badge";
      el.innerHTML = `<span>🏆</span>${escapeHTML(badge)}`;

      box.appendChild(el);
    });
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  // --------------------------------
  // 1000 LEVEL BUTTONS
  // --------------------------------

  function renderLevels() {
    const grid = $("levelGrid");
    grid.innerHTML = "";

    const fragment = document.createDocumentFragment();

    for (let n = 1; n <= TOTAL_LEVELS; n++) {
      const btn = document.createElement("button");

      btn.className = "level-button";
      btn.textContent = n;

      const done = completed.includes(n);
      const open = n <= unlocked;

      if (open) btn.classList.add("unlocked");
      if (done) btn.classList.add("completed");

      if (n === unlocked && !done) {
        btn.classList.add("current");
      }

      btn.disabled = !open;

      btn.addEventListener("click", () => {
        startLevel(n);
      });

      fragment.appendChild(btn);
    }

    grid.appendChild(fragment);
  }

  // --------------------------------
  // DIFFICULTY SYSTEM
  // --------------------------------

  function getDifficulty(level) {
    if (level <= 2) {
      return {
        name: "EASY",
        shapes: [0,1,2,3,4,5]
      };
    }

    if (level <= 4) {
      return {
        name: "EASY - MEDIUM",
        shapes: [0,1,2,3,4,5,6,7,8]
      };
    }

    if (level <= 6) {
      return {
        name: "MEDIUM",
        shapes: [2,3,4,5,6,7,8,9,10]
      };
    }

    if (level <= 8) {
      return {
        name: "MEDIUM - HARD",
        shapes: [3,4,5,6,7,8,9,10,11,12]
      };
    }

    if (level <= 10) {
      return {
        name: "HARD",
        shapes: [4,5,6,7,8,9,10,11,12,13,14,15]
      };
    }

    if (level <= 20) {
      return {
        name: "HARDER",
        shapes: [3,4,5,6,7,8,9,10,11,12,13,14,15]
      };
    }

    if (level <= 50) {
      return {
        name: "VERY HARD",
        shapes: [5,6,7,8,9,10,11,12,13,14,15]
      };
    }

    if (level <= 100) {
      return {
        name: "EXPERT",
        shapes: [6,7,8,9,10,11,12,13,14,15]
      };
    }

    if (level <= 500) {
      return {
        name: "ADVANCED EXPERT",
        shapes: [5,6,7,8,9,10,11,12,13,14,15]
      };
    }

    return {
      name: "EXTREME",
      shapes: [6,7,8,9,10,11,12,13,14,15]
    };
  }

  // --------------------------------
  // START LEVEL
  // --------------------------------

  function startLevel(level) {
    hideOverlay();

    currentLevel = level;
    gameEnded = false;
    drag = null;

    board = Array.from(
      { length: SIZE },
      () => Array(SIZE).fill(null)
    );

    levelScore = 0;

    targetScore = 200 + (level - 1) * 50;

    $("level").textContent = level;
    $("score").textContent = 0;
    $("totalScore").textContent = totalScore;
    $("target").textContent = targetScore;

    const difficulty = getDifficulty(level);

    $("difficulty").textContent = difficulty.name;

    updateProgress();

    renderBoard();
    makePieces();

    showScreen("gameScreen");

    setMessage("Drag a block onto the board!");

    updateMusicButton();
  }

  // --------------------------------
  // BOARD
  // --------------------------------

  function renderBoard() {
    const el = $("board");
    el.innerHTML = "";

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement("div");

        cell.className = "cell";
        cell.dataset.row = r;
        cell.dataset.col = c;

        if (board[r][c]) {
          cell.classList.add("filled");

          cell.style.setProperty(
            "--block",
            board[r][c].block
          );

          cell.style.setProperty(
            "--glow",
            board[r][c].glow
          );
        }

        el.appendChild(cell);
      }
    }
  }

  // --------------------------------
  // CREATE BLOCKS
  // --------------------------------

  function makePieces() {
    const difficulty = getDifficulty(currentLevel);

    pieces = Array.from({ length: 3 }, () => {
      const shapeIndex =
        difficulty.shapes[
          Math.floor(Math.random() * difficulty.shapes.length)
        ];

      const color =
        COLORS[Math.floor(Math.random() * COLORS.length)];

      return {
        shape: SHAPES[shapeIndex].map(p => [...p]),
        block: color[0],
        glow: color[1],
        used: false
      };
    });

    renderPieces();
  }

  function renderPieces() {
    const container = $("pieces");
    container.innerHTML = "";

    pieces.forEach((piece, index) => {
      if (piece.used) return;

      const maxR = Math.max(...piece.shape.map(p => p[0]));
      const maxC = Math.max(...piece.shape.map(p => p[1]));

      const el = document.createElement("div");

      el.className = "piece";

      el.style.gridTemplateColumns =
        `repeat(${maxC + 1}, 27px)`;

      el.style.gridTemplateRows =
        `repeat(${maxR + 1}, 27px)`;

      el.style.setProperty("--block", piece.block);
      el.style.setProperty("--glow", piece.glow);

      const occupied = new Set(
        piece.shape.map(([r,c]) => `${r},${c}`)
      );

      for (let r = 0; r <= maxR; r++) {
        for (let c = 0; c <= maxC; c++) {
          const cell = document.createElement("div");

          cell.className = occupied.has(`${r},${c}`)
            ? "piece-cell"
            : "piece-cell empty";

          el.appendChild(cell);
        }
      }

      el.addEventListener("pointerdown", event => {
        beginDrag(event, index, el);
      });

      container.appendChild(el);
    });
  }

  // --------------------------------
  // DRAG AND DROP
  // --------------------------------

  function beginDrag(event, index, element) {
    if (gameEnded || pieces[index].used) return;

    event.preventDefault();

    drag = {
      index,
      element,
      drop: null
    };

    element.classList.add("dragging");

    window.addEventListener("pointermove", moveDrag);

    window.addEventListener(
      "pointerup",
      endDrag,
      { once: true }
    );
  }

  function moveDrag(event) {
    if (!drag || gameEnded) return;

    const rect = $("board").getBoundingClientRect();

    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;

    clearPreview();

    if (!inside) {
      drag.drop = null;
      return;
    }

    const col = Math.floor(
      (event.clientX - rect.left) / (rect.width / SIZE)
    );

    const row = Math.floor(
      (event.clientY - rect.top) / (rect.height / SIZE)
    );

    showPreview(pieces[drag.index], row, col);

    drag.drop = { row, col };
  }

  function endDrag() {
    window.removeEventListener("pointermove", moveDrag);

    if (!drag) return;

    const active = drag;

    active.element.classList.remove("dragging");

    clearPreview();
    drag = null;

    if (
      !gameEnded &&
      active.drop &&
      canPlace(
        pieces[active.index],
        active.drop.row,
        active.drop.col
      )
    ) {
      placePiece(
        active.index,
        active.drop.row,
        active.drop.col
      );
    }
  }

  function canPlace(piece, row, col) {
    return piece.shape.every(([r,c]) => {
      const rr = row + r;
      const cc = col + c;

      return (
        rr >= 0 &&
        rr < SIZE &&
        cc >= 0 &&
        cc < SIZE &&
        !board[rr][cc]
      );
    });
  }

  function showPreview(piece, row, col) {
    const valid = canPlace(piece, row, col);

    piece.shape.forEach(([r,c]) => {
      const cell = $("board").querySelector(
        `[data-row="${row+r}"][data-col="${col+c}"]`
      );

      if (cell) {
        cell.classList.add(
          valid ? "preview" : "invalid"
        );
      }
    });
  }

  function clearPreview() {
    $("board")
      .querySelectorAll(".preview,.invalid")
      .forEach(cell => {
        cell.classList.remove("preview", "invalid");
      });
  }

  // --------------------------------
  // PLACE BLOCK
  // NO POINTS FOR PLACING BLOCKS
  // --------------------------------

  function placePiece(index, row, col) {
    if (gameEnded) return;

    const piece = pieces[index];

    if (!canPlace(piece, row, col)) return;

    piece.shape.forEach(([r,c]) => {
      board[row+r][col+c] = {
        block: piece.block,
        glow: piece.glow
      };
    });

    piece.used = true;

    // IMPORTANT:
    // Placing a block gives ZERO points.
    // Points are awarded only for clearing lines.

    clearLines();

    $("score").textContent = levelScore;
    $("totalScore").textContent = totalScore;

    updateProgress();

    renderBoard();
    renderPieces();

    savePlayer();

    // CHECK LEVEL COMPLETION
    if (levelScore >= targetScore) {
      completeLevel();
      return;
    }

    // CREATE THREE NEW BLOCKS WHEN ALL ARE USED
    if (pieces.every(p => p.used)) {
      makePieces();
    }

    // CHECK WHETHER ANY REMAINING BLOCK CAN FIT
    if (!hasAnyMove()) {
      showGameOver();
    }
  }

  // --------------------------------
  // CLEAR COMPLETE ROWS AND COLUMNS
  // --------------------------------

  function clearLines() {
    const fullRows = [];
    const fullCols = [];

    // FIND COMPLETE ROWS
    for (let r = 0; r < SIZE; r++) {
      if (board[r].every(Boolean)) {
        fullRows.push(r);
      }
    }

    // FIND COMPLETE COLUMNS
    for (let c = 0; c < SIZE; c++) {
      if (board.every(row => row[c])) {
        fullCols.push(c);
      }
    }

    if (!fullRows.length && !fullCols.length) {
      return;
    }

    // REMOVE COMPLETE ROWS
    fullRows.forEach(r => {
      board[r] = Array(SIZE).fill(null);
    });

    // REMOVE COMPLETE COLUMNS
    fullCols.forEach(c => {
      for (let r = 0; r < SIZE; r++) {
        board[r][c] = null;
      }
    });

    // EACH ROW OR COLUMN = 20% OF TARGET
    const cleared = fullRows.length + fullCols.length;

    const pointsPerLine = Math.round(targetScore * 0.20);

    const bonus = cleared * pointsPerLine;

    levelScore += bonus;
    totalScore += bonus;

    $("score").textContent = levelScore;
    $("totalScore").textContent = totalScore;

    setMessage(
      `Great! ${cleared} line(s) cleared! +${bonus} points`
    );

    updateProgress();
  }

  // --------------------------------
  // CHECK AVAILABLE MOVES
  // --------------------------------

  function hasAnyMove() {
    const available = pieces.filter(p => !p.used);

    if (!available.length) return true;

    return available.some(piece => {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (canPlace(piece, r, c)) {
            return true;
          }
        }
      }

      return false;
    });
  }

  // --------------------------------
  // PROGRESS BAR
  // --------------------------------

  function updateProgress() {
    const percent = Math.min(
      100,
      (levelScore / targetScore) * 100
    );

    $("progress").style.width = `${percent}%`;

    $("progressText").textContent =
      `${levelScore} / ${targetScore}`;
  }

  // --------------------------------
  // ACHIEVEMENTS
  // --------------------------------

  function awardBadge() {
    const milestones = [
      [1, "First Win"],
      [5, "Rising Star"],
      [10, "Puzzle Pro"],
      [25, "Block Master"],
      [50, "Elite Player"],
      [100, "Legend"]
    ];

    milestones.forEach(([level, name]) => {
      if (
        currentLevel >= level &&
        !badges.includes(name)
      ) {
        badges.push(name);
      }
    });
  }

  // --------------------------------
  // LEVEL COMPLETED
  // --------------------------------

  function completeLevel() {
    if (gameEnded) return;

    gameEnded = true;

    if (!completed.includes(currentLevel)) {
      completed.push(currentLevel);
    }

    unlocked = Math.max(
      unlocked,
      Math.min(TOTAL_LEVELS, currentLevel + 1)
    );

    awardBadge();
    savePlayer();

    renderLevels();
    renderBadges();

    showOverlay(
      "LEVEL COMPLETED!",
      `Amazing! You completed level ${currentLevel}!`,
      [
        {
          text: "LEVELS",
          action: () => enterLevels()
        }
      ],
      true
    );

    // SHOW THE COMPLETION ANIMATION,
    // THEN RETURN TO LEVEL SELECTION.
    completionTimer = setTimeout(() => {
      hideOverlay();
      enterLevels();
    }, 2500);
  }

  // --------------------------------
  // GAME OVER
  // --------------------------------

  function showGameOver() {
    if (gameEnded) return;

    gameEnded = true;

    showOverlay(
      "YOU LOST!",
      "No more available moves. Try this level again!",
      [
        {
          text: "RESTART",
          action: () => startLevel(currentLevel)
        },
        {
          text: "BACK",
          action: () => enterLevels()
        }
      ]
    );
  }

  // --------------------------------
  // POPUP AND ANIMATION
  // --------------------------------

  function showOverlay(
    title,
    description,
    actions,
    isWin = false
  ) {
    hideOverlay();

    const style = document.createElement("style");
    style.id = "gameOverlayStyles";

    style.textContent = `
      @keyframes overlayFade {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes popupAppear {
        0% {
          opacity: 0;
          transform: scale(.55) translateY(35px);
        }
        70% {
          transform: scale(1.06) translateY(-5px);
        }
        100% {
          opacity: 1;
          transform: scale(1) translateY(0);
        }
      }

      @keyframes winGlow {
        0%, 100% {
          box-shadow: 0 0 20px #00eaff44;
        }
        50% {
          box-shadow: 0 0 45px #00eaffbb;
        }
      }

      #gameOverlay button {
        cursor: pointer;
        border: 0;
      }

      #gameOverlay .popup-card {
        animation:
          popupAppear .55s cubic-bezier(.2,.9,.3,1.2) both;
      }

      #gameOverlay .win-heading {
        animation: winGlow 1.2s ease-in-out infinite;
      }
    `;

    document.head.appendChild(style);

    const overlay = document.createElement("div");
    overlay.id = "gameOverlay";

    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "9999",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
      background: "rgba(3,7,20,.86)",
      animation: "overlayFade .3s ease"
    });

    const card = document.createElement("div");

    card.className = "popup-card";

    Object.assign(card.style, {
      width: "min(100%,390px)",
      padding: "32px 22px",
      textAlign: "center",
      background: "#141b31",
      border: "1px solid #00eaff",
      borderRadius: "20px",
      boxShadow: "0 0 30px #00eaff44"
    });

    const heading = document.createElement("h2");

    heading.textContent = title;
    heading.style.color = isWin ? "#00eaff" : "#ff6685";
    heading.style.fontSize = "27px";
    heading.style.marginBottom = "15px";

    if (isWin) {
      heading.classList.add("win-heading");
    }

    const paragraph = document.createElement("p");

    paragraph.textContent = description;

    Object.assign(paragraph.style, {
      color: "#cbd7f5",
      lineHeight: "1.6",
      marginBottom: "22px"
    });

    card.append(heading, paragraph);

    actions.forEach(item => {
      const button = document.createElement("button");

      button.textContent = item.text;

      Object.assign(button.style, {
        width: "100%",
        padding: "13px",
        marginTop: "9px",
        borderRadius: "9px",
        color: "white",
        fontWeight: "bold",
        fontSize: "15px",
        background: "linear-gradient(90deg,#00cfff,#8d4dff)"
      });

      button.addEventListener("click", item.action);

      card.appendChild(button);
    });

    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function hideOverlay() {
    if (completionTimer) {
      clearTimeout(completionTimer);
      completionTimer = null;
    }

    $("gameOverlay")?.remove();
    $("gameOverlayStyles")?.remove();
  }

  // --------------------------------
  // BACK TO LEVELS BUTTON
  // --------------------------------

  $("backToLevelsBtn").addEventListener("click", () => {
    hideOverlay();
    enterLevels();
  });

  // --------------------------------
  // RESTART BUTTON
  // --------------------------------

  $("restartBtn").addEventListener("click", () => {
    startLevel(currentLevel);
  });

  // --------------------------------
  // CALM BACKGROUND MUSIC
  // --------------------------------

  function startMusic() {
    if (!musicEnabled) return;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContext) {
      audioContext = new AudioContextClass();

      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.35;

      masterGain.connect(audioContext.destination);
    }

    audioContext.resume();

    if (musicTimer) return;

    const chords = [
      [261.63, 329.63, 392.00],
      [220.00, 261.63, 329.63],
      [174.61, 220.00, 261.63],
      [196.00, 246.94, 293.66]
    ];

    function playChord() {
      if (!audioContext || !musicEnabled) return;

      const chord = chords[musicStep % chords.length];
      musicStep++;

      const now = audioContext.currentTime;

      chord.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = frequency;

        const volume = index === 0 ? 0.035 : 0.022;

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(
          volume,
          now + 1.2
        );

        gain.gain.setValueAtTime(
          volume,
          now + 3.5
        );

        gain.gain.linearRampToValueAtTime(
          0,
          now + 5
        );

        oscillator.connect(gain);
        gain.connect(masterGain);

        oscillator.start(now);
        oscillator.stop(now + 5.1);
      });
    }

    playChord();

    musicTimer = setInterval(playChord, 5000);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }

    if (audioContext && audioContext.state !== "closed") {
      audioContext.suspend();
    }

    updateMusicButton();
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;

    if (musicEnabled) {
      startMusic();
    } else {
      stopMusic();
    }

    updateMusicButton();
  }

  function updateMusicButton() {
    const button = $("musicToggleBtn");

    if (!button) return;

    button.textContent = musicEnabled
      ? "♫ MUSIC ON"
      : "♫ MUSIC OFF";
  }

  // ADD MUSIC BUTTON TO EXISTING GAME HEADING
  function createMusicButton() {
    const heading = document.querySelector(".game-heading");

    if (!heading || $("musicToggleBtn")) return;

    const button = document.createElement("button");

    button.id = "musicToggleBtn";
    button.type = "button";
    button.textContent = "♫ MUSIC ON";

    Object.assign(button.style, {
      padding: "9px 13px",
      borderRadius: "8px",
      border: "1px solid #00eaff",
      color: "white",
      background: "#18213c",
      cursor: "pointer",
      fontWeight: "bold"
    });

    button.addEventListener("click", toggleMusic);

    heading.appendChild(button);

    updateMusicButton();
  }

  // --------------------------------
  // RESTORE SAVED PROFILE
  // --------------------------------

  if (player?.name) {
    username.value = player.name;

    avatarData = player.avatar || "";

    if (avatarData) {
      avatar.src = avatarData;
    }
  }

  createMusicButton();

  showScreen("welcomeScreen");

})();
