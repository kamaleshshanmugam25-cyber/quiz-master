import React from "react";
import { useNavigate } from "react-router-dom";

export default function Landing() {
  const navigate = useNavigate();
  return (
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"linear-gradient(135deg,#6a11cb,#2575fc)"}}>
      <div style={{background:"#fff",padding:32,borderRadius:12,boxShadow:"0 10px 30px rgba(0,0,0,0.15)",textAlign:"center",width:360}}>
        <h1 style={{marginTop:0,marginBottom:16,color:"#333"}}>Quiz Master</h1>
        <p style={{marginTop:0,marginBottom:24,color:"#666"}}>Choose an option to continue</p>
        <button onClick={()=>navigate("/admin-login")} style={{width:"100%",padding:14,marginBottom:12,borderRadius:8,border:"none",background:"#6a11cb",color:"#fff",fontWeight:700,cursor:"pointer"}}>Host Game</button>
        <button onClick={()=>navigate("/join")} style={{width:"100%",padding:14,borderRadius:8,border:"2px solid #6a11cb",background:"#fff",color:"#6a11cb",fontWeight:700,cursor:"pointer"}}>Play a Game</button>
      </div>
    </div>
  );
}


