import { 
  initializeApp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";

import { 
  getFirestore, collection, addDoc, getDocs, updateDoc, doc, getDoc 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAArxExpgDnRkpUUwUm-ujEIxhOwVJUzYE",
  authDomain: "inventario-sito.firebaseapp.com",
  projectId: "inventario-sito",
  storageBucket: "inventario-sito.firebasestorage.app",
  messagingSenderId: "697634998146",
  appId: "1:697634998146:web:926db34f74bac7e8bbb19b",
  measurementId: "G-T13PEP1RW5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let ruolo = "";
let userName = "";

// LISTE NOMI AUTORIZZATI
const mentorList = [
  "christian lombardi","sebastiano riboli","matteo roncarati","pierluigi mollica",
  "ilaria descrovi","filippo lugli","marta agodi","sofia passerini","sara fiorini",
  "anna oliynyk","chiara fiorica","elia malano","giacomo saletti",
  "lucia dallarche","lucia dall arche","francesca maietti","chiara simoncini"
];

const coordinatorList = [
  "alessandro sgarzi","lorenzo soffritti","filippo lovo",
  "maria cristina trevissoi","maria trevissoi","cristina trevissoi",
  "anna folegani","valentina rolando","francesca descisciolo","gabriella galassi"
];

// NORMALIZZAZIONE
function normalizeName(name){
  return name.trim().toLowerCase().replace(/’/g,"'").replace(/'/g,"").replace(/\s+/g," ");
}

// LOGIN
function login(roleType){
  let pass = prompt("Password " + roleType + ":");
  if(roleType === "coordinatore" && pass !== "coord123") return alert("Password errata!");
  if(roleType === "mentor" && pass !== "mentor123") return alert("Password errata!");

  let nome = normalizeName(prompt("Inserisci il tuo nome e cognome:"));

  if(coordinatorList.includes(nome)){ ruolo="coordinator"; userName=nome; updateUI(); loadData(); return; }
  if(mentorList.includes(nome)){ ruolo="mentor"; userName=nome; updateUI(); loadData(); return; }

  alert("Nome non autorizzato!");
}

window.loginCoordinator = () => login("coordinatore");
window.loginMentor = () => login("mentor");

// AGGIUNGI OGGETTO
window.addItem = async function(){
  if(ruolo !== "coordinator") return;

  let nome = document.getElementById("nome").value.trim();
  let categoria = document.getElementById("categoria").value.trim();
  let quantita = document.getElementById("quantita").value.trim();
  let descrizione = document.getElementById("descrizione").value.trim();
  let luogo = document.getElementById("luogo").value.trim();

  if(!nome || !categoria || !quantita || !descrizione || !luogo){
    alert("Compila TUTTI i campi!");
    return;
  }

  await addDoc(collection(db,"inventario"),{
    nome, categoria, quantita, descrizione, luogo,
    disponibile:true,
    presiDa:[],
    dataPrestito:""
  });

  document.getElementById("nome").value="";
  document.getElementById("categoria").value="";
  document.getElementById("quantita").value="";
  document.getElementById("descrizione").value="";
  document.getElementById("luogo").value="";

  loadData();
};

// PRENDI (uno alla volta)
window.prendi = async function(id){
  if(ruolo !== "mentor" && ruolo !== "coordinator") return;

  const ref = doc(db,"inventario",id);
  const snap = await getDoc(ref);
  const d = snap.data();

  let nuovaQuantita = Number(d.quantita) - 1;
  let nuovoArray = d.presiDa || [];
  nuovoArray.push(userName);

  const oggi = new Date().toISOString().slice(0,10);

  await updateDoc(ref,{
    quantita: nuovaQuantita,
    disponibile: nuovaQuantita > 0,
    presiDa: nuovoArray,
    dataPrestito: oggi
  });

  loadData();
};

// RESTITUISCI (uno alla volta)
window.restituisci = async function(id){
  const ref = doc(db,"inventario",id);
  const snap = await getDoc(ref);
  const d = snap.data();

  let lista = d.presiDa || [];
  let userNorm = normalizeName(userName);

  let index = lista.findIndex(x => normalizeName(x) === userNorm);
  if(index === -1){
    alert("Non risulta che tu abbia preso questo oggetto!");
    return;
  }

  lista.splice(index,1);
  let nuovaQuantita = Number(d.quantita) + 1;

  await updateDoc(ref,{
    quantita: nuovaQuantita,
    disponibile: true,
    presiDa: lista
  });

  loadData();
};

// CARICA INVENTARIO
async function loadData(){
  const querySnapshot = await getDocs(collection(db,"inventario"));
  let html="";

  querySnapshot.forEach(docu=>{
    let d = docu.data();
    let id = docu.id;

    const userNorm = normalizeName(userName);
    const listaNorm = (d.presiDa||[]).map(x=>normalizeName(x));

    const mostraPrendi = d.disponibile && (ruolo==="mentor" || ruolo==="coordinator");
    const mostraRestituisci = listaNorm.includes(userNorm);

    html += `
      <tr>
        <td>${d.nome}</td>
        <td>${d.categoria}</td>
        <td>${d.quantita}</td>
        <td>${d.descrizione}</td>
        <td>${d.luogo}</td>
        <td>${d.dataPrestito || "-"}</td>
        <td class="${d.disponibile ? "disponibile" : "non-disponibile"}">
          ${d.disponibile ? "Disponibile" : "Non disponibile"}
        </td>
        <td>${(d.presiDa && d.presiDa.length>0) ? d.presiDa.join(", ") : "-"}</td>
        <td>
          ${mostraPrendi ? `<button onclick="prendi('${id}')">Prendi</button>` : ""}
          ${mostraRestituisci ? `<button onclick="restituisci('${id}')">Restituisci</button>` : ""}
        </td>
      </tr>
    `;
  });

  document.getElementById("tabella").innerHTML = html;
}

// RICERCA
window.filtraTabella = function(){
  const filtro = document.getElementById("search").value.toLowerCase();
  const righe = document.querySelectorAll("#tabella tr");

  righe.forEach(riga=>{
    const testo = riga.innerText.toLowerCase();
    riga.style.display = testo.includes(filtro) ? "" : "none";
  });
};

// UI
function updateUI(){
  if(ruolo==="coordinator"){
    document.getElementById("form").style.display="block";
    document.getElementById("ruolo").innerText="Modalità: Coordinatore ("+userName+")";
  } else if(ruolo==="mentor"){
    document.getElementById("form").style.display="none";
    document.getElementById("ruolo").innerText="Modalità: Mentor ("+userName+")";
  } else {
    document.getElementById("form").style.display="none";
    document.getElementById("ruolo").innerText="Modalità: Solo visualizzazione";
  }
}

loadData();
updateUI();
