"use client";

import { useEffect, useRef } from "react";
import { initialArtifactData, useArtifact } from "@/hooks/use-artifact";
import { artifactDefinitions } from "./artifact";
import { useDataStream } from "./data-stream-provider";

export function DataStreamHandler() {
  const { dataStream,setDataStream } = useDataStream();

  const { artifact, setArtifact, setMetadata } = useArtifact();

  useEffect(() => {
    if (!dataStream?.length) {
      return;
    }

    const newDeltas = dataStream.slice();
    setDataStream([]);

    for (const delta of newDeltas) {
      const artifactDefinition = artifactDefinitions.find(
        (currentArtifactDefinition) =>
          currentArtifactDefinition.kind === artifact.kind
      );

      if (artifactDefinition?.onStreamPart) {
        artifactDefinition.onStreamPart({
          streamPart: delta,
          setArtifact,
          setMetadata,
        });
      }

      setArtifact((draftArtifact) => {
        if (!draftArtifact) {
          return { ...initialArtifactData, status: "streaming" };
        }

        switch (delta.type) {
          case "data-id":
            return {
              ...draftArtifact,
              documentId: delta.data,
              status: "streaming",
            };

          case "data-title":
            return {
              ...draftArtifact,
              title: delta.data,
              status: "streaming",
            };

          case "data-kind":
            return {
              ...draftArtifact,
              kind: delta.data,
              status: "streaming",
            };

          case "data-clear":
            return {
              ...draftArtifact,
              content: "",
              status: "streaming",
            };

          case "data-finish":
            return {
              ...draftArtifact,
              status: "idle",
            };

          case "data-polkadot-wallet":
            // Already handled by onStreamPart - just return current state
            return draftArtifact;

          case "data-polkadot-transaction":
            // Already handled by onStreamPart - just return current state
            return draftArtifact;

          case "data-txDelta":
            // Handle transaction updates
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('polkadot-tx-update', { detail: delta.data })
              );
            }
            return draftArtifact;

          case "data-walletUpdate":
            // Handle wallet updates
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('polkadot-wallet-update', { detail: delta.data })
              );
            }
            return draftArtifact;

          case "data-bawpStateChange":
            // Handle BAWP state changes
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('bawp-state-change', { detail: delta.data })
              );
            }
            return draftArtifact;

          default:
            return draftArtifact;
        }
      });
    }
  }, [dataStream, setArtifact, setMetadata, artifact]);

  return null;
}
