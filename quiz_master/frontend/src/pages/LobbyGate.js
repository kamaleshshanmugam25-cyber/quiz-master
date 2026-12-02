import React, { useEffect, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import Lobby from "./Lobby";
import VideoLoader from "../components/VideoLoader";
import { apiUrl } from "../config";
import axios from "axios";

export default function LobbyGate() {
  const { sessionCode } = useParams();

  const normalizedSessionCode = String(sessionCode || "")
    .trim()
    .toUpperCase();

  const [isValid, setIsValid] = useState(null);

  const playerName =
    sessionStorage.getItem(`playerName_${normalizedSessionCode}`) ||
    sessionStorage.getItem("playerName");

  const token = localStorage.getItem(
    `joined_token_${normalizedSessionCode}`
  );

  useEffect(() => {
    let isMounted = true;

    const validateSession = async () => {
      try {
        if (!normalizedSessionCode) {
          if (isMounted) setIsValid(false);
          return;
        }

        const url = apiUrl(`api/session/${normalizedSessionCode}/`);

        if (!url) {
          if (isMounted) setIsValid(false);
          return;
        }

        await axios.get(url);
        if (isMounted) setIsValid(true);
      } catch (err) {
        if (isMounted) setIsValid(false);
      }
    };

    validateSession();
    return () => { isMounted = false; };
  }, [normalizedSessionCode]);

    if (isValid === null) {
    return (
      <VideoLoader
        title="Verifying Session..."
        subtitle="Connecting to executive session lounge"
      />
    );
  }

  if (
    !isValid ||
    !playerName ||
    String(playerName).trim() === "" ||
    !token
  ) {
    return (
      <Navigate
        to={`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`}
        replace
      />
    );
  }

  return <Lobby />;
}