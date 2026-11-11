import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// No StrictMode: the original behaviour modules bind listeners once per page
// load, and a double-mounted effect would start the router twice.
ReactDOM.createRoot(document.getElementById('root')).render(<App />)
