// import React, { useEffect, useRef, useState } from "react";
// import { useNavigate } from "react-router-dom";

// export default function AdminProfileMenu() {
//   const navigate = useNavigate();
//   const [open, setOpen] = useState(false);
//   const containerRef = useRef(null);

//   const username = (() => {
//     try {
//       const u = localStorage.getItem("adminUsername");
//       if (u && typeof u === "string" && u.trim().length > 0) return u;
//     } catch {}
//     return ("Admin");
//   })();

//   useEffect(() => {
//     const handleClick = (e) => {
//       if (!containerRef.current) return;
//       if (!containerRef.current.contains(e.target)) setOpen(false);
//     };
//     document.addEventListener("click", handleClick);
//     return () => document.removeEventListener("click", handleClick);
//   }, []);

//   const logout = () => {
//     try {
//       localStorage.removeItem("authToken");
//       // Optional: clear cached admin username so login screen is clean next time
//       // localStorage.removeItem("adminUsername");
//     } catch {}
//     setOpen(false);
//     navigate("/admin-login");
//   };

//   return (
//     <div
//       ref={containerRef}
//       style={{ position: "fixed", top: 20, right: 20, zIndex: 2000 }}
//     >
//       <button
//         onClick={() => setOpen((v) => !v)}
//         style={{
//           display: "flex",
//           alignItems: "center",
//           gap: 8,
//           background: "rgba(255,255,255,0.95)",
//           color: "#111827",
//           border: "1px solid #e5e7eb",
//           borderRadius: 9999,
//           padding: "6px 12px",
//           cursor: "pointer",
//           boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
//         }}
//       >
//         <svg
//           width="20"
//           height="20"
//           viewBox="0 0 24 24"
//           fill="none"
//           xmlns="http://www.w3.org/2000/svg"
//           aria-hidden
//           style={{ display: "block" }}
//         >
//           <circle cx="12" cy="8" r="3.75" stroke="#6b7280" strokeWidth="1.8" />
//           <path d="M4.5 19c0-3.6 3.9-5.4 7.5-5.4S19.5 15.4 19.5 19" stroke="#6b7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
//         </svg>
//         <span style={{ fontWeight: 600 }}>{username}</span>
//         <span style={{ fontSize: 12, color: "#6b7280" }}>▼</span>
//       </button>

//       {open && (
//         <div
//           style={{
//             position: "absolute",
//             right: 0,
//             marginTop: 8,
//             background: "#fff",
//             border: "1px solid #e5e7eb",
//             borderRadius: 10,
//             boxShadow: "0 10px 25px rgba(0,0,0,0.12)",
//             overflow: "hidden",
//             minWidth: 160,
//           }}
//         >
//           <button
//             onClick={logout}
//             style={{
//               width: "100%",
//               textAlign: "left",
//               padding: "10px 12px",
//               background: "transparent",
//               border: "none",
//               color: "#dc2626",
//               fontWeight: 600,
//               cursor: "pointer",
//             }}
//             onMouseEnter={(e) => {
//               e.currentTarget.style.backgroundColor = "#fef2f2";
//             }}
//             onMouseLeave={(e) => {
//               e.currentTarget.style.backgroundColor = "transparent";
//             }}
//           >
//             Logout
//           </button>
//         </div>
//       )}
//     </div>
//   );
// }
