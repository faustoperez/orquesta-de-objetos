
// Click en los pads
// Itero por pista para tener el índice y poder consultar la velocity de cada pista al activar un pad
document.querySelectorAll('.pista').forEach(function(pista, indice) {
  pista.querySelectorAll('.pad').forEach(function(paso) {
    paso.addEventListener('click', function() {
      paso.classList.toggle('activo');
      // La opacidad del pad se mapea con la velocity, mínimo 20% para que el pad se vea en todos los casos
      if (paso.classList.contains('activo')) {
        paso.style.opacity = 0.2 + (velocidades[indice] / 127) * 0.8;
      } else {
        paso.style.opacity = '';
      }
    });
  });
});



// Secuenciador

let pasoActual = 0;
let intervalo = null;

const marcadores = document.querySelectorAll('.marcador');
const sliderBpm = document.getElementById('bpm');
const valorBpm = document.querySelector('.controles span');
const btnPlay = document.querySelectorAll('.controles button')[0];
const btnStop = document.querySelectorAll('.controles button')[1];

valorBpm.textContent = sliderBpm.value;

// Mueve el playhead a la posición del paso actual
function actualizarPlayhead() {
  marcadores.forEach(function(m) { m.classList.remove('activo'); });
  marcadores[pasoActual].classList.add('activo');
}

// Avanza un paso y toca las notas. 
function avanzarPaso() {
  pasoActual = (pasoActual + 1) % 16; // El % 16 hace que vuelva a 0 al llegar al final
  actualizarPlayhead();
  enviarNotas();
}

btnPlay.addEventListener('click', function() {
  if (intervalo) return; // Si ya está reproduciendo, no hace nada
  actualizarPlayhead();
  // 60000ms / BPM / 4 da el intervalo en ms para una corchea (cuatro pasos por negra)
  intervalo = setInterval(avanzarPaso, 60000 / sliderBpm.value / 4);
});

btnStop.addEventListener('click', function() {
  clearInterval(intervalo);
  intervalo = null;
  pasoActual = 0;
  actualizarPlayhead();
});

// Al cambiar el BPM reinicio el intervalo para que el tempo cambie en tiempo real
sliderBpm.addEventListener('input', function() {
  valorBpm.textContent = sliderBpm.value;
  if (intervalo) {
    clearInterval(intervalo);
    intervalo = setInterval(avanzarPaso, 60000 / sliderBpm.value / 4);
  }
});



// Web MIDI API
// https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API

const notas = [48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59]; // C3 hasta B3
const velocidades = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100];
const probabilidades = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100];

let midiOutput = null;

const btnConectar = document.querySelector('.midi button');
const midiPunto = document.querySelector('.midi-punto');
const midiTexto = document.querySelector('.midi span:last-of-type');
const pistas = document.querySelectorAll('.pista');

// Esta es mi configuración personal para troubleshooting
// Busco primero el IAC Driver -- macOS para enrutar MIDI y probar
function onMIDISuccess(midi) {
  for (const output of midi.outputs.values()) {
    if (output.name.includes('IAC')) {
      midiOutput = output;
      break;
    }
  }

  // Si no está, se conecta al primer dispositivo disponible.
  if (!midiOutput) midiOutput = midi.outputs.values().next().value;

  if (midiOutput) {
    midiPunto.classList.remove('desconectado');
    midiPunto.classList.add('conectado');
    midiTexto.textContent = midiOutput.name;
  }
}

function onMIDIFailure() {
  midiTexto.textContent = 'No se puede acceder al MIDI';
}

btnConectar.addEventListener('click', function() {
  navigator.requestMIDIAccess().then(onMIDISuccess, onMIDIFailure);
});

// Recorre las 12 pistas y envía una nota MIDI por cada paso activo.
// Aplica la probabilidad antes de enviar la nota
function enviarNotas() {
  pistas.forEach(function(pista, indice) {
    const paso = pista.querySelectorAll('.pad')[pasoActual];
    if (!paso.classList.contains('activo')) return;
    if (Math.random() * 100 > probabilidades[indice]) return;

    paso.classList.add('sonando');
    setTimeout(function() { paso.classList.remove('sonando'); }, 150);

    if (!midiOutput) return;
    const nota = notas[indice];
    midiOutput.send([0x90, nota, velocidades[indice]]); // noteOn: canal 1, nota, velocity
    midiOutput.send([0x80, nota, 0x00], performance.now() + 100); // noteOff después de 100ms
  });
}



// Modal de configuración de pista

const panel = document.querySelector('.panel');
const panelTitulo = document.querySelector('.panel strong');
const panelInputs = document.querySelectorAll('.panel input');
const panelSpans = document.querySelectorAll('.panel span');
let pistaActual = null;

// Abre / cierra la modal al hacer clic en el botón de la pista.
document.querySelectorAll('.pista-btn').forEach(function(btn, indice) {
  btn.addEventListener('click', function() {
    if (pistaActual === indice && !panel.classList.contains('oculto')) {
      panel.classList.add('oculto');
      pistaActual = null;
      return;
    }
    pistaActual = indice;
    panelTitulo.textContent = indice + 1;
    panelInputs[0].value = velocidades[indice];
    panelSpans[0].textContent = velocidades[indice];
    panelInputs[1].value = probabilidades[indice];
    panelSpans[1].textContent = probabilidades[indice] + '%';
    // Posiciono el panel debajo del botón con un márgen
    const rect = btn.getBoundingClientRect();
    panel.style.top = (rect.bottom + 8) + 'px';
    panel.style.left = rect.left + 'px';
    panel.classList.remove('oculto');
  });
});

// Al cambiar la velocity actualizo el array y cambio la opacidad de los pads activos
panelInputs[0].addEventListener('input', function() {
  panelSpans[0].textContent = panelInputs[0].value;
  velocidades[pistaActual] = parseInt(panelInputs[0].value);
  pistas[pistaActual].querySelectorAll('.pad.activo').forEach(function(paso) {
    paso.style.opacity = 0.2 + (velocidades[pistaActual] / 127) * 0.8;
  });
});

panelInputs[1].addEventListener('input', function() {
  panelSpans[1].textContent = panelInputs[1].value + '%';
  probabilidades[pistaActual] = parseInt(panelInputs[1].value);
});

// Cierra la modal al hacer click fuera
document.addEventListener('click', function(e) {
  if (!panel.contains(e.target) && !e.target.classList.contains('pista-btn')) {
    panel.classList.add('oculto');
    pistaActual = null;
  }
});
