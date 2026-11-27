import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

export default function Login() {

  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");

  const login = useAuthStore((s)=>s.login);

  const navigate = useNavigate();

  const handleLogin = async () => {

    try{

      await login(email,password);

      navigate("/dashboard");

    }catch{

      alert("Login failed");

    }

  };

  return (
    <div style={{padding:40}}>

      <h1>AttackSimulator Login</h1>

      <input
        placeholder="email"
        value={email}
        onChange={(e)=>setEmail(e.target.value)}
      />

      <br/>

      <input
        type="password"
        placeholder="password"
        value={password}
        onChange={(e)=>setPassword(e.target.value)}
      />

      <br/>

      <button onClick={handleLogin}>
        Login
      </button>

    </div>
  );

}