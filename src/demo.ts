// Percorso di esempio: fa vedere tutta l'app anche senza chiave AI.
import type { Course } from './types.ts'

export const demoCourse: Course = {
  id: 'demo-java',
  skill: 'Basi di Java',
  level: 'principiante',
  depth: 'veloce',
  tone: 'informale',
  tests: [],
  stages: [
    {
      title: 'Primo programma',
      goal: 'Scrivere, capire ed eseguire un programma che stampa del testo.',
      lesson: {
        feed: [
          { kind: 'idea', title: 'Tutto sta in una classe', body: 'In Java il codice vive dentro le classi. Il file si chiama come la classe pubblica.', code: 'public class Ciao {\n}' },
          { kind: 'idea', title: 'Il punto di partenza', body: 'L’esecuzione comincia dal metodo main. Senza main il programma non parte.', code: 'public static void main(String[] args) {\n}' },
          { kind: 'esempio', title: 'Stampare una riga', body: 'System.out.println scrive il testo e poi va a capo.', code: 'System.out.println("Ciao!");' },
          { kind: 'errore', title: 'Punto e virgola', body: 'Ogni istruzione finisce con ; e se lo dimentichi il compilatore si ferma.' },
          { kind: 'trucco', title: 'Maiuscole contano', body: 'String e string sono cose diverse: Java distingue maiuscole e minuscole.' },
          { kind: 'idea', title: 'Compilare, poi eseguire', body: 'javac trasforma il sorgente in bytecode, java lo esegue sulla macchina virtuale.', code: 'javac Ciao.java\njava Ciao' },
        ],
        examples: [
          {
            title: 'Il tuo primo programma',
            steps: ['Crea il file Ciao.java', 'Dichiara la classe Ciao', 'Aggiungi il metodo main', 'Stampa un saluto, compila ed esegui'],
            code: 'public class Ciao {\n  public static void main(String[] args) {\n    System.out.println("Ciao!");\n  }\n}',
          },
        ],
        quiz: [
          { q: 'Come si deve chiamare il file della classe pubblica Ciao?', options: ['main.java', 'Ciao.java', 'ciao.class', 'Java.ciao'], answer: 1, why: 'Il nome del file coincide con quello della classe pubblica, maiuscole comprese.' },
          { q: 'Da dove parte l’esecuzione?', options: ['Dalla prima riga del file', 'Dal metodo main', 'Dalla classe String', 'Da println'], answer: 1, why: 'La macchina virtuale cerca il metodo main.' },
          { q: 'Cosa produce javac?', options: ['Bytecode', 'Un documento', 'Codice Python', 'Un’immagine'], answer: 0, why: 'javac compila il sorgente in bytecode (.class).' },
          { q: 'Quale istruzione stampa senza andare a capo?', options: ['System.out.print', 'System.out.println', 'System.in.read', 'return'], answer: 0, why: 'print resta sulla stessa riga, println va a capo.' },
          { q: 'Cosa racchiude il corpo di una classe?', options: ['Parentesi tonde', 'Parentesi quadre', 'Parentesi graffe', 'Virgolette'], answer: 2, why: 'I blocchi di codice stanno fra { e }.' },
          { q: 'Con quale estensione salvi il codice sorgente?', options: ['.class', '.java', '.jar', '.txt'], answer: 1, why: 'Il sorgente è .java, il compilato è .class.' },
        ],
        truefalse: [
          { s: 'println va a capo dopo aver stampato.', answer: true, why: 'print invece resta sulla stessa riga.' },
          { s: 'Java non distingue tra maiuscole e minuscole.', answer: false, why: 'Le distingue sempre.' },
          { s: 'Un’istruzione termina con il punto e virgola.', answer: true, why: 'È la regola di base della sintassi.' },
          { s: 'Si può eseguire un file .java appena scritto anche senza metodo main.', answer: false, why: 'Serve un main da cui partire.' },
          { s: 'Il testo fra virgolette si chiama stringa.', answer: true, why: 'Per esempio "Ciao!".' },
        ],
        pairs: [
          { a: 'javac', b: 'compila' },
          { a: 'java', b: 'esegue' },
          { a: 'main', b: 'punto di partenza' },
          { a: 'println', b: 'stampa e va a capo' },
        ],
        order: [{ prompt: 'Dal file al risultato', items: ['Scrivo Ciao.java', 'Compilo con javac', 'Ottengo Ciao.class', 'Eseguo con java'] }],
        fill: [{ sentence: 'System.out.___("Ciao");', answer: 'println', options: ['println', 'write', 'echo'] }],
        flashcards: [
          { front: 'Cos’è il bytecode?', back: 'Il codice intermedio che la macchina virtuale Java esegue.' },
          { front: 'Cosa vuol dire JVM?', back: 'Java Virtual Machine, la macchina virtuale di Java.' },
          { front: 'Differenza tra print e println', back: 'println va a capo dopo il testo, print no.' },
        ],
        challenge: {
          task: 'Scrivi un programma che stampa il tuo nome e, sotto, la tua abilità preferita. Incolla qui il codice.',
          criteria: ['Una classe con il metodo main', 'Due righe stampate', 'Sintassi corretta'],
        },
        summary: [
          { heading: 'Struttura', text: 'Un programma Java è fatto di classi. Il metodo main è il punto da cui parte l’esecuzione.' },
          { heading: 'Compilazione', text: 'javac compila il file .java in bytecode .class, che java esegue sulla macchina virtuale.' },
        ],
      },
    },
    {
      title: 'Variabili e tipi',
      goal: 'Conservare numeri e testi scegliendo il tipo giusto.',
      lesson: {
        feed: [
          { kind: 'idea', title: 'Una scatola con un nome', body: 'Una variabile ha un tipo, un nome e un valore.', code: 'int eta = 17;' },
          { kind: 'idea', title: 'I tipi più usati', body: 'int per gli interi, double per i decimali, boolean per vero o falso, String per il testo.' },
          { kind: 'errore', title: 'Divisione fra interi', body: 'Tra due int la divisione taglia i decimali.', code: 'int r = 7 / 2; // 3' },
          { kind: 'trucco', title: 'Nomi che parlano', body: 'prezzoTotale dice più di p. In Java si usa il camelCase.' },
          { kind: 'esempio', title: 'Unire testo e numeri', body: 'Con + un numero si attacca a una stringa.', code: 'System.out.println("Anni: " + eta);' },
        ],
        examples: [
          {
            title: 'Calcolare un totale',
            steps: ['Salva il prezzo in un double', 'Salva la quantità in un int', 'Moltiplica e stampa'],
            code: 'double prezzo = 2.5;\nint quantita = 4;\nSystem.out.println(prezzo * quantita); // 10.0',
          },
        ],
        quiz: [
          { q: 'Quale tipo usi per 3,14?', options: ['int', 'boolean', 'double', 'String'], answer: 2, why: 'double contiene numeri con la virgola.' },
          { q: 'Quanto vale 7 / 2 tra int?', options: ['3.5', '3', '4', 'Errore'], answer: 1, why: 'La parte decimale viene scartata.' },
          { q: 'Quale dichiarazione è corretta?', options: ['int = x 5;', 'x int = 5;', 'int x = 5;', 'int x := 5;'], answer: 2, why: 'Prima il tipo, poi il nome, poi il valore.' },
          { q: 'Come si scrive una costante in Java?', options: ['const int X = 1;', 'final int X = 1;', 'static X = 1;', 'let X = 1;'], answer: 1, why: 'final impedisce di riassegnare.' },
          { q: 'Cosa stampa System.out.println("2" + 3)?', options: ['5', '23', 'Errore', '6'], answer: 1, why: 'Con una stringa, + unisce i testi.' },
          { q: 'Quale nome di variabile segue il camelCase?', options: ['prezzo_totale', 'PrezzoTotale', 'prezzoTotale', 'prezzototale'], answer: 2, why: 'Iniziale minuscola, poi maiuscola a ogni parola.' },
          { q: 'Quale tipo contiene un testo?', options: ['char[]', 'String', 'Text', 'word'], answer: 1, why: 'String è la classe per i testi.' },
        ],
        truefalse: [
          { s: 'boolean può valere solo true o false.', answer: true, why: 'Sono gli unici due valori.' },
          { s: 'String si scrive con la s minuscola.', answer: false, why: 'È una classe: si scrive String.' },
          { s: 'Una variabile int può contenere 4,5.', answer: false, why: 'int accetta solo numeri interi.' },
          { s: 'Il valore di una variabile normale può cambiare.', answer: true, why: 'Solo final lo blocca.' },
        ],
        pairs: [
          { a: 'int', b: 'numero intero' },
          { a: 'double', b: 'numero decimale' },
          { a: 'boolean', b: 'vero o falso' },
          { a: 'String', b: 'testo' },
        ],
        order: [{ prompt: 'Componi la dichiarazione', items: ['int', 'punti', '=', '10', ';'] }],
        fill: [{ sentence: '___ nome = "Ada";', answer: 'String', options: ['String', 'int', 'boolean'] }],
        flashcards: [
          { front: 'Cosa fa final?', back: 'Impedisce di riassegnare la variabile.' },
          { front: 'Cos’è il camelCase?', back: 'Parole unite, con la maiuscola dalla seconda: prezzoTotale.' },
        ],
        challenge: {
          task: 'Dichiara le variabili per un prodotto (nome, prezzo, disponibile) e stampale in una frase.',
          criteria: ['Un String, un double e un boolean', 'Una sola frase stampata'],
        },
        summary: [
          { heading: 'Tipi', text: 'int, double, boolean e String coprono gran parte dei primi programmi.' },
          { heading: 'Attenzione', text: 'La divisione tra interi scarta i decimali: usa un double se ti servono.' },
        ],
      },
    },
    { title: 'Scelte con if', goal: 'Far decidere al programma cosa fare.' },
    { title: 'Cicli', goal: 'Ripetere istruzioni con for e while.' },
    { title: 'Metodi', goal: 'Dividere il programma in pezzi riutilizzabili.' },
  ],
  demoTest: [
    { type: 'choice', stage: 0, q: 'Quale metodo avvia un programma Java?', options: ['start', 'main', 'run', 'init'], answer: 1, why: 'Si parte da main.' },
    { type: 'choice', stage: 0, q: 'Quale comando compila Ciao.java?', options: ['java Ciao', 'javac Ciao.java', 'compile Ciao', 'run Ciao.java'], answer: 1, why: 'javac è il compilatore.' },
    { type: 'choice', stage: 0, q: 'Cosa manca in System.out.println("a")', options: ['Il punto e virgola', 'Il tipo', 'La classe', 'Niente'], answer: 0, why: 'Le istruzioni finiscono con ;' },
    { type: 'choice', stage: 1, q: 'Che tipo ha il valore true?', options: ['String', 'int', 'boolean', 'double'], answer: 2, why: 'true e false sono boolean.' },
    { type: 'choice', stage: 1, q: 'Quanto vale 9 / 4 tra int?', options: ['2.25', '2', '3', '1'], answer: 1, why: 'I decimali vengono scartati.' },
    { type: 'choice', stage: 2, q: 'Quando viene eseguito il blocco di un if?', options: ['Sempre', 'Se la condizione è vera', 'Se la condizione è falsa', 'Mai'], answer: 1, why: 'if esegue il blocco solo con condizione vera.' },
    { type: 'choice', stage: 3, q: 'Quante volte gira for (int i = 0; i < 3; i++)?', options: ['2', '3', '4', 'Infinite'], answer: 1, why: 'i vale 0, 1 e 2.' },
    { type: 'choice', stage: 4, q: 'Cosa indica void davanti a un metodo?', options: ['Che è privato', 'Che non restituisce valori', 'Che è vuoto', 'Che è statico'], answer: 1, why: 'void significa nessun valore di ritorno.' },
  ],
}
