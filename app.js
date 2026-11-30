"use strict";

/* ---------- Model: estado e regras do jogo ---------- */
class GameModel {
  constructor() {
    this.linhasVencedoras = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];
    this.placar = { X: 0, O: 0, empates: 0 };
    this.novaPartida();
  }

  novaPartida() {
    this.casas = Array(9).fill(null);
    this.jogadorAtual = "X";
    this.encerrada = false;
    this.vencedor = null;
    this.linhaVencedora = [];
  }

  zerarPlacar() {
    this.placar = { X: 0, O: 0, empates: 0 };
  }

  jogar(indice) {
    if (this.encerrada) return { ok: false, motivo: "encerrada" };
    if (this.casas[indice] !== null) return { ok: false, motivo: "ocupada" };

    this.casas[indice] = this.jogadorAtual;

    const linha = this.buscarTrinca();
    if (linha) {
      this.encerrada = true;
      this.vencedor = this.jogadorAtual;
      this.linhaVencedora = linha;
      this.placar[this.vencedor] += 1;
      return { ok: true, fim: "vitoria" };
    }

    if (this.casas.every((c) => c !== null)) {
      this.encerrada = true;
      this.placar.empates += 1;
      return { ok: true, fim: "empate" };
    }

    this.jogadorAtual = this.jogadorAtual === "X" ? "O" : "X";
    return { ok: true, fim: null };
  }

  buscarTrinca() {
    for (const linha of this.linhasVencedoras) {
      const [a, b, c] = linha;
      if (this.casas[a] && this.casas[a] === this.casas[b] && this.casas[a] === this.casas[c]) {
        return linha;
      }
    }
    return null;
  }
}

/* ---------- View: tudo que mexe no DOM ---------- */
class GameView {
  constructor() {
    this.elTabuleiro = document.getElementById("tabuleiro");
    this.elStatus = document.getElementById("status");
    this.elPlacarX = document.getElementById("placar-x");
    this.elPlacarO = document.getElementById("placar-o");
    this.elPlacarEmpates = document.getElementById("placar-empates");
    this.btnNova = document.getElementById("btn-nova");
    this.btnZerar = document.getElementById("btn-zerar");
    this.botoes = [];
    this.contextoAudio = null;
    this.criarCasas();
  }

  criarCasas() {
    for (let i = 0; i < 9; i++) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "casa";
      botao.dataset.indice = String(i);
      this.elTabuleiro.appendChild(botao);
      this.botoes.push(botao);
    }
  }

  nomeCasa(i) {
    return "linha " + (Math.floor(i / 3) + 1) + ", coluna " + ((i % 3) + 1);
  }

  desenhar(modelo) {
    this.botoes.forEach((botao, i) => {
      const marca = modelo.casas[i];
      botao.textContent = marca || "";
      botao.className = "casa";
      if (marca) botao.classList.add(marca === "X" ? "marca-x" : "marca-o");
      if (modelo.linhaVencedora.includes(i)) botao.classList.add("vencedora");

      const descricao = marca ? "ocupada por " + marca : "vazia";
      botao.setAttribute("aria-label", "Casa " + this.nomeCasa(i) + ", " + descricao);
      botao.disabled = modelo.encerrada || marca !== null;
    });

    this.elPlacarX.textContent = modelo.placar.X;
    this.elPlacarO.textContent = modelo.placar.O;
    this.elPlacarEmpates.textContent = modelo.placar.empates;

    if (modelo.vencedor) {
      this.mostrarStatus("Jogador " + modelo.vencedor + " venceu!", "fim");
    } else if (modelo.encerrada) {
      this.mostrarStatus("Partida empatada!", "empate");
    } else {
      this.mostrarStatus(
        "Vez do Jogador " + modelo.jogadorAtual,
        modelo.jogadorAtual === "O" ? "vez-o" : ""
      );
    }
  }

  mostrarStatus(texto, classe) {
    this.elStatus.textContent = texto;
    this.elStatus.className = "status" + (classe ? " " + classe : "");
  }

  avisarJogadaInvalida(indice) {
    const botao = this.botoes[indice];
    botao.classList.remove("recusada");
    void botao.offsetWidth;
    botao.classList.add("recusada");
    this.mostrarStatus("Jogada inválida: essa casa já está ocupada.", "aviso");
    this.apitar();
  }

  apitar() {
    try {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return;
      if (!this.contextoAudio) this.contextoAudio = new Contexto();
      const osc = this.contextoAudio.createOscillator();
      const ganho = this.contextoAudio.createGain();
      osc.type = "square";
      osc.frequency.value = 180;
      ganho.gain.value = 0.04;
      osc.connect(ganho);
      ganho.connect(this.contextoAudio.destination);
      osc.start();
      osc.stop(this.contextoAudio.currentTime + 0.12);
    } catch (e) {
      /* sem áudio disponível, o aviso visual já basta */
    }
  }

  confirmarZerar() {
    return window.confirm("Deseja realmente zerar o placar? Essa ação não pode ser desfeita.");
  }
}

/* ---------- Controller: liga eventos, modelo e view ---------- */
class GameController {
  constructor(modelo, view) {
    this.modelo = modelo;
    this.view = view;

    this.view.elTabuleiro.addEventListener("click", (ev) => this.aoClicarCasa(ev));
    this.view.btnNova.addEventListener("click", () => this.aoNovaPartida());
    this.view.btnZerar.addEventListener("click", () => this.aoZerarPlacar());

    this.view.desenhar(this.modelo);
  }

  aoClicarCasa(ev) {
    const botao = ev.target.closest(".casa");
    if (!botao) return;

    const indice = Number(botao.dataset.indice);
    const resultado = this.modelo.jogar(indice);

    if (!resultado.ok) {
      if (resultado.motivo === "ocupada") this.view.avisarJogadaInvalida(indice);
      return;
    }
    this.view.desenhar(this.modelo);
  }

  aoNovaPartida() {
    this.modelo.novaPartida();
    this.view.desenhar(this.modelo);
  }

  aoZerarPlacar() {
    if (!this.view.confirmarZerar()) return;
    this.modelo.zerarPlacar();
    this.modelo.novaPartida();
    this.view.desenhar(this.modelo);
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    new GameController(new GameModel(), new GameView());
  });
} else {
  module.exports = { GameModel };
}
