import {API_BASE_URL} from "./apiConfig";

export async function momentRequest(id,path="",method="GET",body) {
  const response=await fetch(`${API_BASE_URL}/api/prospects/${encodeURIComponent(id)}/moments${path}`,{
    method,headers:{Authorization:`Bearer ${localStorage.getItem("prospector-auth-token")||""}`,"Content-Type":"application/json"},
    ...(body?{body:JSON.stringify(body)}:{}),
  });
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"Unable to preserve moment.");
  return data;
}
