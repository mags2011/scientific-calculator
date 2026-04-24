const expressionEl = document.querySelector("#expression");
const resultEl = document.querySelector("#result");
const statusEl = document.querySelector("#status");
const historyListEl = document.querySelector("#history-list");
const memoryIndicatorEl = document.querySelector("#memory-indicator");
const copyButton = document.querySelector("#copy-result");
const themeToggleButton = document.querySelector("#theme-toggle");
const layoutToggleButton = document.querySelector("#layout-toggle");
const infoButton = document.querySelector("#info-button");
const infoDialog = document.querySelector("#info-dialog");
const closeInfoButton = document.querySelector("#close-info");
const scientificPanel = document.querySelector("#scientific-pad");
const angleButtons = [...document.querySelectorAll("[data-angle]")];
const inputButtons = [...document.querySelectorAll("[data-insert]")];
const actionButtons = [...document.querySelectorAll("[data-action]")];

const FUNCTIONS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sqrt", "ln", "log", "abs", "exp", "floor", "ceil", "round",
]);

const CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
};

const OPERATORS = {
  "+": { precedence: 2, associativity: "left", args: 2 },
  "-": { precedence: 2, associativity: "left", args: 2 },
  "*": { precedence: 3, associativity: "left", args: 2 },
  "/": { precedence: 3, associativity: "left", args: 2 },
  "%": { precedence: 3, associativity: "left", args: 2 },
  "^": { precedence: 4, associativity: "right", args: 2 },
  "u-": { precedence: 5, associativity: "right", args: 1 },
  "!": { precedence: 6, associativity: "left", args: 1 },
};

const state = {
  expression: "",
  result: 0,
  memory: 0,
  angleMode: "deg",
  history: [],
  theme: "light",
  scientificVisible: false,
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem("scientific-calculator-state") || "{}");
    if (typeof saved.expression === "string") state.expression = saved.expression;
    if (typeof saved.result === "number") state.result = saved.result;
    if (typeof saved.memory === "number") state.memory = saved.memory;
    if (saved.angleMode === "deg" || saved.angleMode === "rad") state.angleMode = saved.angleMode;
    if (Array.isArray(saved.history)) state.history = saved.history.slice(0, 8);
    if (saved.theme === "light" || saved.theme === "dark") state.theme = saved.theme;
    if (typeof saved.scientificVisible === "boolean") state.scientificVisible = saved.scientificVisible;
  } catch {
    statusEl.textContent = "Etat local ignore";
  }
}

function persistState() {
  localStorage.setItem("scientific-calculator-state", JSON.stringify(state));
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Erreur";
  if (Number.isInteger(value)) return value.toString();
  const rounded = Number.parseFloat(value.toPrecision(12));
  return rounded.toString();
}

function degToRad(value) {
  return value * (Math.PI / 180);
}

function radToDeg(value) {
  return value * (180 / Math.PI);
}

function factorial(value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("Factorielle definie pour les entiers positifs");
  }
  let total = 1;
  for (let i = 2; i <= value; i += 1) total *= i;
  return total;
}

function applyFunction(name, arg) {
  const usingDeg = state.angleMode === "deg";
  switch (name) {
    case "sin":
      return Math.sin(usingDeg ? degToRad(arg) : arg);
    case "cos":
      return Math.cos(usingDeg ? degToRad(arg) : arg);
    case "tan":
      return Math.tan(usingDeg ? degToRad(arg) : arg);
    case "asin":
      return usingDeg ? radToDeg(Math.asin(arg)) : Math.asin(arg);
    case "acos":
      return usingDeg ? radToDeg(Math.acos(arg)) : Math.acos(arg);
    case "atan":
      return usingDeg ? radToDeg(Math.atan(arg)) : Math.atan(arg);
    case "sqrt":
      return Math.sqrt(arg);
    case "ln":
      return Math.log(arg);
    case "log":
      return Math.log10(arg);
    case "abs":
      return Math.abs(arg);
    case "exp":
      return Math.exp(arg);
    case "floor":
      return Math.floor(arg);
    case "ceil":
      return Math.ceil(arg);
    case "round":
      return Math.round(arg);
    default:
      throw new Error(`Fonction inconnue: ${name}`);
  }
}

function tokenize(input) {
  const source = input.replace(/\s+/g, "");
  const tokens = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (/\d|\./.test(char)) {
      let number = char;
      index += 1;
      while (index < source.length && /[\d.]/.test(source[index])) {
        number += source[index];
        index += 1;
      }
      if ((number.match(/\./g) || []).length > 1) throw new Error("Nombre invalide");
      tokens.push({ type: "number", value: Number(number) });
      continue;
    }

    if (/[a-z]/i.test(char)) {
      let word = char;
      index += 1;
      while (index < source.length && /[a-z]/i.test(source[index])) {
        word += source[index];
        index += 1;
      }
      const lowered = word.toLowerCase();
      if (FUNCTIONS.has(lowered)) {
        tokens.push({ type: "function", value: lowered });
      } else if (lowered === "ans") {
        tokens.push({ type: "number", value: state.result });
      } else if (Object.hasOwn(CONSTANTS, lowered)) {
        tokens.push({ type: "number", value: CONSTANTS[lowered] });
      } else {
        throw new Error(`Symbole inconnu: ${word}`);
      }
      continue;
    }

    if ("+-*/^%!(),".includes(char)) {
      if (char === "(" || char === ")") {
        tokens.push({ type: "paren", value: char });
      } else if (char === ",") {
        tokens.push({ type: "comma", value: char });
      } else {
        tokens.push({ type: "operator", value: char });
      }
      index += 1;
      continue;
    }

    throw new Error(`Caractere non supporte: ${char}`);
  }

  return tokens;
}

function toRpn(tokens) {
  const output = [];
  const stack = [];

  tokens.forEach((token, index) => {
    if (token.type === "number") {
      output.push(token);
      return;
    }

    if (token.type === "function") {
      stack.push(token);
      return;
    }

    if (token.type === "comma") {
      while (stack.length && stack[stack.length - 1].value !== "(") {
        output.push(stack.pop());
      }
      return;
    }

    if (token.type === "operator") {
      let operator = token.value;
      const prev = tokens[index - 1];
      if (
        operator === "-" &&
        (!prev || (prev.type === "operator" && prev.value !== "!") || (prev.type === "paren" && prev.value === "(") || prev.type === "comma")
      ) {
        operator = "u-";
      }
      const currentOp = OPERATORS[operator];

      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.type !== "operator") break;
        const topOp = OPERATORS[top.value];
        const shouldPop =
          (currentOp.associativity === "left" && currentOp.precedence <= topOp.precedence) ||
          (currentOp.associativity === "right" && currentOp.precedence < topOp.precedence);
        if (!shouldPop) break;
        output.push(stack.pop());
      }

      stack.push({ type: "operator", value: operator });
      return;
    }

    if (token.type === "paren" && token.value === "(") {
      stack.push(token);
      return;
    }

    if (token.type === "paren" && token.value === ")") {
      while (stack.length && stack[stack.length - 1].value !== "(") {
        output.push(stack.pop());
      }
      if (!stack.length) throw new Error("Parentheses desequilibrees");
      stack.pop();
      if (stack.length && stack[stack.length - 1].type === "function") {
        output.push(stack.pop());
      }
    }
  });

  while (stack.length) {
    const token = stack.pop();
    if (token.type === "paren") throw new Error("Parentheses desequilibrees");
    output.push(token);
  }

  return output;
}

function evaluateRpn(tokens) {
  const stack = [];

  tokens.forEach((token) => {
    if (token.type === "number") {
      stack.push(token.value);
      return;
    }

    if (token.type === "function") {
      if (stack.length < 1) throw new Error("Expression incomplete");
      stack.push(applyFunction(token.value, stack.pop()));
      return;
    }

    if (token.type === "operator") {
      if (token.value === "u-") {
        if (stack.length < 1) throw new Error("Expression incomplete");
        stack.push(-stack.pop());
        return;
      }

      if (token.value === "!") {
        if (stack.length < 1) throw new Error("Expression incomplete");
        stack.push(factorial(stack.pop()));
        return;
      }

      if (stack.length < 2) throw new Error("Expression incomplete");
      const right = stack.pop();
      const left = stack.pop();

      switch (token.value) {
        case "+":
          stack.push(left + right);
          break;
        case "-":
          stack.push(left - right);
          break;
        case "*":
          stack.push(left * right);
          break;
        case "/":
          if (right === 0) throw new Error("Division par zero");
          stack.push(left / right);
          break;
        case "%":
          if (right === 0) throw new Error("Modulo par zero");
          stack.push(left % right);
          break;
        case "^":
          stack.push(left ** right);
          break;
        default:
          throw new Error("Operateur inconnu");
      }
    }
  });

  if (stack.length !== 1 || !Number.isFinite(stack[0])) {
    throw new Error("Calcul impossible");
  }

  return stack[0];
}

function evaluateExpression(expression) {
  const tokens = tokenize(expression);
  const rpn = toRpn(tokens);
  return evaluateRpn(rpn);
}

function saveToHistory(expression, value) {
  state.history.unshift({ expression, value: formatNumber(value) });
  state.history = state.history.slice(0, 8);
}

function notifyParentHeight() {
  const payload = {
    type: "scientific-calculator:resize",
    height: document.documentElement.scrollHeight,
  };
  window.parent.postMessage(payload, "*");
}

function renderHistory() {
  historyListEl.innerHTML = "";
  if (!state.history.length) {
    const item = document.createElement("li");
    item.className = "history__item--empty";
    item.textContent = " ";
    historyListEl.appendChild(item);
    return;
  }

  state.history.forEach((entry) => {
    const item = document.createElement("li");
    item.className = "history__item";
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<span class="history__item-expression">${entry.expression}</span><span class="history__item-result">${entry.value}</span>`;
    button.addEventListener("click", () => {
      state.expression = entry.expression;
      render();
    });
    item.appendChild(button);
    historyListEl.appendChild(item);
  });
}

function render() {
  document.body.dataset.theme = state.theme;
  expressionEl.textContent = state.expression || "0";
  resultEl.textContent = formatNumber(state.result);
  memoryIndicatorEl.setAttribute("title", `Memoire: ${formatNumber(state.memory)}`);
  scientificPanel.classList.toggle("is-visible", state.scientificVisible);
  layoutToggleButton.textContent = state.scientificVisible ? "Sci active" : "Basique/Sci";
  themeToggleButton.textContent = state.theme === "dark" ? "Sombre actif" : "Clair/Sombre";
  angleButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.angle === state.angleMode);
  });
  renderHistory();
  persistState();
  requestAnimationFrame(notifyParentHeight);
}

function setStatus(message) {
  statusEl.textContent = message;
}

function insertValue(value) {
  state.expression += value;
  setStatus("Saisie en cours");
  render();
}

function clearExpression() {
  state.expression = "";
  state.result = 0;
  setStatus("Expression effacee");
  render();
}

function backspace() {
  state.expression = state.expression.slice(0, -1);
  setStatus("Dernier caractere supprime");
  render();
}

function toggleSign() {
  if (!state.expression.trim()) {
    state.expression = "-";
  } else if (state.expression.startsWith("-")) {
    state.expression = state.expression.slice(1);
  } else {
    state.expression = `-${state.expression}`;
  }
  setStatus("Signe inverse");
  render();
}

function runEvaluation() {
  if (!state.expression.trim()) return;
  try {
    const value = evaluateExpression(state.expression);
    state.result = value;
    saveToHistory(state.expression, value);
    setStatus("Calcul reussi");
    render();
  } catch (error) {
    setStatus(error.message);
    resultEl.textContent = "Erreur";
  }
}

function updateMemory(action) {
  switch (action) {
    case "mc":
      state.memory = 0;
      setStatus("Memoire effacee");
      break;
    case "mr":
      state.expression += formatNumber(state.memory);
      setStatus("Memoire inseree");
      break;
    case "mplus":
      state.memory += state.result;
      setStatus("Resultat ajoute a la memoire");
      break;
    case "mminus":
      state.memory -= state.result;
      setStatus("Resultat retire de la memoire");
      break;
    case "ans":
      state.expression += formatNumber(state.result);
      setStatus("Dernier resultat insere");
      break;
    case "clear-history":
      state.history = [];
      setStatus("Historique efface");
      break;
    default:
      return;
  }
  render();
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(formatNumber(state.result));
    setStatus("Resultat copie");
  } catch {
    setStatus("Copie indisponible");
  }
}

inputButtons.forEach((button) => {
  button.addEventListener("click", () => insertValue(button.dataset.insert));
});

actionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "clear") clearExpression();
    else if (action === "backspace") backspace();
    else if (action === "evaluate") runEvaluation();
    else if (action === "toggle-sign") toggleSign();
    else updateMemory(action);
  });
});

angleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.angleMode = button.dataset.angle;
    setStatus(`Mode ${state.angleMode.toUpperCase()}`);
    render();
  });
});

copyButton.addEventListener("click", copyResult);

themeToggleButton.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  setStatus(`Theme ${state.theme === "dark" ? "sombre" : "clair"}`);
  render();
});

layoutToggleButton.addEventListener("click", () => {
  state.scientificVisible = !state.scientificVisible;
  setStatus(state.scientificVisible ? "Mode scientifique" : "Mode basique");
  render();
});

infoButton.addEventListener("click", () => {
  infoDialog.showModal();
});

memoryIndicatorEl.addEventListener("click", () => {
  infoDialog.showModal();
});

closeInfoButton.addEventListener("click", () => {
  infoDialog.close();
});

infoDialog.addEventListener("click", (event) => {
  const rect = infoDialog.getBoundingClientRect();
  const clickedOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;
  if (clickedOutside) infoDialog.close();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    runEvaluation();
    return;
  }

  if (event.key === "Backspace") {
    event.preventDefault();
    backspace();
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    clearExpression();
    return;
  }

  if (/[\d+\-*/%^().]/.test(event.key)) {
    insertValue(event.key);
    return;
  }

  if (/^[a-z]$/i.test(event.key)) {
    insertValue(event.key.toLowerCase());
  }
});

window.addEventListener("message", (event) => {
  if (event.data?.type === "scientific-calculator:set-expression" && typeof event.data.expression === "string") {
    state.expression = event.data.expression;
    setStatus("Expression recue");
    render();
  }
});

loadState();
render();
