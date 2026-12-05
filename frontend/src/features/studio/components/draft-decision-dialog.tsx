"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type SwitchProps = {
  mode: "switch";
  currentPiece: string;
  currentStep: number;
  nextPiece: string;
  onResume: () => void;
  onStartFresh: () => void;
};

type ReplaceProps = {
  mode: "replace";
  currentPiece: string;
  nextPiece: string;
  onCancel: () => void;
  onReplace: () => void;
};

type DiscardProps = {
  mode: "discard";
  currentPiece: string;
  onCancel: () => void;
  onDiscard: () => void;
};

type Props = SwitchProps | ReplaceProps | DiscardProps;

export function DraftDecisionDialog(props: Props) {
  const initialFocusRef = useRef<HTMLButtonElement>(null);
  const dismiss = props.mode === "switch" ? props.onResume : props.onCancel;
  const title = props.mode === "switch"
    ? "You have an unfinished design in progress"
    : props.mode === "replace"
      ? `Replace your unfinished ${props.currentPiece} design?`
      : `Start over with your ${props.currentPiece} design?`;
  const description = props.mode === "switch"
    ? `You were working on ${props.currentPiece} (Step ${props.currentStep}). Resume it, or start fresh with ${props.nextPiece}? Starting fresh discards the old design.`
    : props.mode === "replace"
      ? `Reordering ${props.nextPiece} will replace your unfinished design. Your current selections will be discarded only if you choose Replace.`
      : "Starting over discards this saved design from this device.";

  return (
    <Dialog open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent initialFocus={initialFocusRef} aria-labelledby="draft-dialog-title" aria-describedby="draft-dialog-description">
        <div className="flex items-start justify-between gap-4">
          <DialogTitle id="draft-dialog-title">{title}</DialogTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11"
            aria-label={props.mode === "switch" ? "Close and resume current design" : "Close and keep current design"}
            onClick={dismiss}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <DialogDescription id="draft-dialog-description" className="mt-3">{description}</DialogDescription>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {props.mode === "switch" ? (
            <>
              <Button ref={initialFocusRef} type="button" variant="outline" onClick={props.onResume}>
                Resume {props.currentPiece}
              </Button>
              <Button type="button" onClick={props.onStartFresh}>
                Start fresh with {props.nextPiece}
              </Button>
            </>
          ) : props.mode === "replace" ? (
            <>
              <Button ref={initialFocusRef} type="button" variant="outline" onClick={props.onCancel}>
                Keep my design
              </Button>
              <Button type="button" onClick={props.onReplace}>Replace and reorder</Button>
            </>
          ) : (
            <>
              <Button ref={initialFocusRef} type="button" variant="outline" onClick={props.onCancel}>
                Keep designing
              </Button>
              <Button type="button" variant="destructive" onClick={props.onDiscard}>Discard draft</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
