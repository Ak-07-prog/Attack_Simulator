import { useEffect, useState } from "react";
import api from "../../api/axios";

export default function Dashboard(){

  const [scenarios,setScenarios] = useState([]);

  useEffect(()=>{

    const load = async ()=>{

      try{

        const res = await api.get("/api/orgs/69b54fb796f4c38dfa1a2920/scenarios");

        setScenarios(res.data?.scenarios || []);

      }catch(e){
        console.error(e);
      }

    };

    load();

  },[]);

  return(

    <div style={{padding:40}}>

      <h1>AttackSimulator Dashboard</h1>

      <h2>Scenarios</h2>

      {scenarios.length === 0 && <p>No scenarios yet</p>}

      {scenarios.map(s=>(
        <div key={s._id}>
          {s.name}
        </div>
      ))}

    </div>

  );

}