
import { initializeApp } from 'firebase/app'
import { initializeFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: "AIzaSyBIvKPrT4DRVMTDW_0m0QtFr2h40e_Galo",
  authDomain: "minilager-motto-battle.firebaseapp.com",
  projectId: "minilager-motto-battle",
  storageBucket: "minilager-motto-battle.firebasestorage.app",
  messagingSenderId: "789550345645",
  appId: "1:789550345645:web:f32414a8d5122f8c8a0524"
}

const app = initializeApp(firebaseConfig)

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true
})

export const auth = getAuth(app)

export default app
