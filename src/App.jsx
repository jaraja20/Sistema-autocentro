import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Operador from './pages/Operador';
import Pantalla from './pages/Pantalla';
import Admin from './pages/Admin';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Operador />} />
        <Route path="/operador" element={<Operador />} />
        <Route path="/pantalla" element={<Pantalla />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </Router>
  );
}

export default App;
