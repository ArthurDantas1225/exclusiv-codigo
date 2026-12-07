"use client";
import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";

function ImageResource(props: ImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={`catalog-image-unavailable${props.className ? ` ${props.className}` : ""}`} role="img" aria-label={props.alt ? `${props.alt}: imagem indisponível` : "Imagem indisponível"}><b aria-hidden="true">E</b><strong>EXCLUSIV</strong><span>Foto indisponível</span></span>;
  return <NextImage {...props} onError={(event) => { setFailed(true); props.onError?.(event); }} />;
}

export default function CatalogImage(props: ImageProps) {
  return <ImageResource key={typeof props.src === "string" ? props.src : JSON.stringify(props.src)} {...props} />;
}
