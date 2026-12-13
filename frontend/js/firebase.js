import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDlsTul8PYJQs2su55o1kJkOH-JHUnSkrg",
  authDomain: "sistema-manutencao-2bfa5.firebaseapp.com",
  projectId: "sistema-manutencao-2bfa5",
  storageBucket: "sistema-manutencao-2bfa5.firebasestorage.app",
  messagingSenderId: "889093132252",
  appId: "1:889093132252:web:86667400aaf0bfe6b70919",
  measurementId: "G-TRW7MYXLT9"
};

// Initialize Firebase
const firebaseApp = initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);
