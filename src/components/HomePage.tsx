import { cn, extractYouTubeVideoId, fetchYouTubeThumbnail } from "../lib/utils";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  IconCheck,
  IconDownload,
  IconLoader2,
  IconPlus,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { useDropzone } from "react-dropzone";
import {
  generateThumbnails,
  getStoredApiKey,
  setStoredApiKey,
  GeneratedImage,
} from "../lib/gemini";
import { Lightbox } from "./Lightbox";

const TEMPLATE_THUMBNAILS = [
  { id: "1", src: "/1.jpg", name: "Kinetic contrast" },
  { id: "2", src: "/2.jpg", name: "Creator close-up" },
  { id: "3", src: "/3.jpg", name: "Editorial pop" },
];

const FEATURES = [
  {
    title: "AI-Powered Generation",
    description:
      "Turn a creator brief into polished 16:9 thumbnail concepts tuned for contrast, hierarchy, and click appeal.",
  },
  {
    title: "Reference Image Support",
    description:
      "Upload assets or pull a YouTube thumbnail reference so Gemini can understand the look you want.",
  },
  {
    title: "Multiple Variations",
    description:
      "Generate three distinct directions per run and keep the strongest options in your workspace.",
  },
  {
    title: "Instant Downloads",
    description:
      "Preview, download, or remove every generated thumbnail without leaving the flow.",
  },
];

const FAQS = [
  {
    question: "How does the thumbnail generator work?",
    answer:
      "Enter a prompt, optionally upload a reference image, and provide your Gemini API key. The AI will generate multiple YouTube thumbnail variations based on your input.",
  },
  {
    question: "Can I use a reference image?",
    answer:
      "Yes. You can upload an image or use a YouTube video thumbnail as a visual reference to guide the generation process.",
  },
  {
    question: "How many thumbnails are generated?",
    answer:
      "Each generation creates three unique thumbnail variations, giving you multiple options to choose from.",
  },
  {
    question: "Is my API key and data secure?",
    answer:
      "Yes. Your Gemini API key is stored locally in your browser and never shared with third-party servers. Uploaded images are not stored by the platform, and all requests are sent directly to Google's Gemini API.",
  },
];


interface HomePageProps {
  prompt: string;
  referenceImages: File[];
  selectedTemplate: string | null;
  onChange?: (files: File[]) => void;
  onPromptChange?: (prompt: string) => void;
  onReferenceImagesChange: (files: File[]) => void;
  onTemplateSelect: (template: string | null) => void;
}

export const HomePage = ({
  prompt,
  referenceImages,
  selectedTemplate,
  onChange,
  onPromptChange,
  onReferenceImagesChange,
  onTemplateSelect,
}: HomePageProps) => {
  const [files, setFiles] = useState<File[]>([]);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [tempApiKey, setTempApiKey] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [isLoadingThumbnail, setIsLoadingThumbnail] = useState(false);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<GeneratedImage[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useEffect(() => {
    const storedKey = getStoredApiKey();
    if (storedKey) {
      setApiKey(storedKey);
    }
  }, []);

  useEffect(() => {
    if (files.length > 0 && files[0].type.startsWith("image/")) {
      const objectUrl = URL.createObjectURL(files[0]);
      setImagePreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }

    setImagePreview(null);
  }, [files]);

  const handleFileChange = (newFiles: File[]) => {
    setFiles((prevFiles) => [...prevFiles, ...newFiles]);
    setGeneratedImages([]);
    onChange && onChange(newFiles);
  };

  const handleRemoveFile = () => {
    setFiles([]);
    setGeneratedImages([]);
  };

  const handleSaveApiKey = () => {
    if (tempApiKey.trim()) {
      setStoredApiKey(tempApiKey.trim());
      setApiKey(tempApiKey.trim());
      setTempApiKey("");
    }
  };

  const handleRemoveApiKey = () => {
    setApiKey(null);
    localStorage.removeItem("gemini_api_key");
  };

  const handleReferenceImageAdd = (newFiles: File[]) => {
    onReferenceImagesChange([...referenceImages, ...newFiles]);
  };

  const handleRemoveReference = (index: number) => {
    onReferenceImagesChange(referenceImages.filter((_, i) => i !== index));
  };

  const handleAddYouTubeThumbnail = async () => {
    if (!youtubeUrl.trim()) {
      setYoutubeError("Please enter a YouTube URL");
      return;
    }

    setYoutubeError(null);
    setIsLoadingThumbnail(true);

    try {
      const videoId = extractYouTubeVideoId(youtubeUrl.trim());
      if (!videoId) {
        setYoutubeError("Invalid YouTube URL format");
        return;
      }

      const thumbnailFile = await fetchYouTubeThumbnail(videoId);
      onReferenceImagesChange([...referenceImages, thumbnailFile]);
      setYoutubeUrl("");
    } catch (err) {
      console.error("Error fetching YouTube thumbnail:", err);
      setYoutubeError(
        err instanceof Error
          ? err.message
          : "Failed to fetch thumbnail. Please try again.",
      );
    } finally {
      setIsLoadingThumbnail(false);
    }
  };

  const handleGenerate = async () => {
    if (!apiKey) {
      setError("Please add your Gemini API key first");
      return;
    }

    if (!prompt.trim()) {
      setError("Please enter a prompt");
      return;
    }

    setError(null);
    setIsGenerating(true);
    setGeneratedImages([]);

    try {
      const images = await generateThumbnails(
        apiKey,
        prompt,
        files[0],
        referenceImages.length > 0 ? referenceImages : undefined,
        selectedTemplate,
        3,
        (newImage: GeneratedImage) => {
          setGeneratedImages((prev) => [...prev, newImage]);
        },
      );

      if (images.length === 0) {
        setError("No images were generated. Please try again.");
      }
    } catch (err) {
      console.error("Generation error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to generate thumbnails",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (image: GeneratedImage, index: number) => {
    const link = document.createElement("a");
    link.href = `data:${image.mimeType};base64,${image.data}`;
    link.download = `thumbnail-${index + 1}.png`;
    link.click();
  };

  const openLightbox = (images: GeneratedImage[], index: number) => {
    setLightboxImages(images);
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const { getRootProps, isDragActive } = useDropzone({
    multiple: false,
    noClick: true,
    onDrop: handleFileChange,
    onDropRejected: (dropError) => {
      console.log(dropError);
    },
  });

  const canGenerate = apiKey && prompt.trim();

  return (
    <>
      <AuroraBackground />

      <div className="relative z-10 mx-auto flex w-full max-w-[1500px] flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-16 sm:px-6 lg:px-8">
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="sticky top-3 z-30 mx-auto flex w-full max-w-6xl items-center justify-between rounded-full px-3 py-3 text-sm glass-soft sm:px-5"
        >
          <a href="#" className="flex items-center gap-3" aria-label="CreatorForge home">
            <span className="grid size-10 place-items-center rounded-full bg-linear-to-br from-[#7C3AED] via-[#EC4899] to-[#22D3EE] shadow-lg shadow-fuchsia-500/20">
              <IconUpload className="size-5 text-white" />
            </span>
            <span className="hidden font-semibold tracking-tight text-white sm:inline">
              CreatorForge
            </span>
          </a>
          <a
            href="#generator"
            className="rounded-full bg-white/10 px-4 py-2 font-medium text-white transition hover:bg-white/16 focus-visible:focus-glow"
          >
            Open generator
          </a>
        </motion.header>

        <section className="flex min-h-[calc(100svh-5rem)] flex-col items-center justify-center py-16 text-center sm:py-24 lg:py-28">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05 }}
            className="mb-5 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-100 glass-soft"
          >
            AI thumbnail studio for creators
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: "easeOut" }}
            className="max-w-5xl text-balance text-4xl font-black tracking-[-0.06em] text-white sm:text-6xl lg:text-7xl"
          >
            YouTube Thumbnail Generator Using{" "}
            <span className="bg-linear-to-r from-[#7C3AED] via-[#EC4899] to-[#22D3EE] bg-clip-text text-transparent">
              Gemini
            </span>{" "}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.22 }}
            className="mt-6 max-w-2xl text-pretty text-base leading-8 text-white/66 sm:text-lg"
          >
            Generate thumbnail variations using Google Gemini and your personal API key. The key is stored locally on your device, images are not stored by the platform, and generation requests are sent directly to Gemini.
          </motion.p>
          <motion.a
            href="#generator"
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.98 }}
            className="mt-9 rounded-full bg-linear-to-r from-[#7C3AED] via-[#EC4899] to-[#22D3EE] px-7 py-4 text-sm font-bold text-white shadow-2xl shadow-fuchsia-500/25 focus-visible:focus-glow"
          >
            Generate your first set
          </motion.a>
        </section>

        <section id="generator" className="scroll-mt-24 py-8 sm:py-12">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="glass-panel overflow-hidden rounded-[32px] p-3 sm:rounded-[40px] sm:p-5 lg:p-6"
          >
            <div className="flex flex-col gap-5 rounded-[28px] bg-[#050505]/52 p-4 sm:rounded-[34px] sm:p-6 lg:p-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-200/80">
                    Generator workspace
                  </p>
                  <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-white sm:text-4xl">
                    Build the thumbnail brief in one place.
                  </h2>
                </div>
                <ApiKeyControl
                  apiKey={apiKey}
                  tempApiKey={tempApiKey}
                  setTempApiKey={setTempApiKey}
                  onSave={handleSaveApiKey}
                  onRemove={handleRemoveApiKey}
                />
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)]">
                <div className="flex min-w-0 flex-col gap-5">
                  <div className="rounded-[32px] p-3 glass-soft" {...getRootProps()}>
                    <motion.div
                      onClick={handleClick}
                      whileHover={{ scale: 1.005 }}
                      className={cn(
                        "group/file relative flex cursor-pointer items-center justify-center overflow-hidden rounded-[28px] border border-dashed border-white/12 bg-white/[0.035] p-5 transition sm:p-8",
                        files.length > 0
                          ? "min-h-[260px] sm:min-h-[380px]"
                          : "min-h-[340px] sm:min-h-[460px]",
                        isDragActive && "border-cyan-300/70 bg-cyan-300/10",
                      )}
                    >
                      <input
                        ref={fileInputRef}
                        id="file-upload-handle"
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleFileChange(Array.from(e.target.files || []))
                        }
                        className="hidden"
                      />

                      {!imagePreview && <GridPattern />}

                      {!files.length && (
                        <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center justify-center text-center">
                          <motion.div
                            animate={{
                              y: isDragActive ? -8 : 0,
                              scale: isDragActive ? 1.06 : 1,
                            }}
                            transition={{ type: "spring", stiffness: 260, damping: 20 }}
                            className="grid size-28 place-items-center rounded-[32px] bg-linear-to-br from-white/22 to-white/5 shadow-2xl shadow-cyan-500/10 ring-1 ring-white/10 sm:size-36"
                          >
                            <IconUpload className="size-10 text-cyan-100 sm:size-12" />
                          </motion.div>
                          <h3 className="mt-7 text-2xl font-bold tracking-[-0.03em] text-white">
                            {isDragActive ? "Drop your image here" : "Upload a main subject"}
                          </h3>
                          <p className="mt-3 max-w-md text-sm leading-7 text-white/58 sm:text-base">
                            Drag and drop a thumbnail base, face, product shot, screenshot, or
                            creator asset. PNG, JPG, and GIF are supported.
                          </p>
                        </div>
                      )}

                      {files.length > 0 && imagePreview && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="relative z-10 w-full max-w-3xl"
                        >
                          <div className="relative overflow-hidden rounded-[28px] bg-black/30 shadow-2xl shadow-black/40 ring-1 ring-white/10">
                            <img
                              src={imagePreview}
                              alt="Uploaded image preview"
                              className="max-h-[420px] w-full object-contain"
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFile();
                              }}
                              className="absolute right-4 top-4 rounded-full bg-black/55 p-2 text-white backdrop-blur transition hover:bg-black/75 focus-visible:focus-glow"
                              title="Remove image"
                              aria-label="Remove uploaded image"
                            >
                              <IconX className="size-5" />
                            </button>
                          </div>
                          <div className="mt-4 flex items-center justify-between gap-4 px-1 text-sm text-white/60">
                            <p className="min-w-0 truncate">{files[0].name}</p>
                            <p className="shrink-0">
                              {(files[0].size / (1024 * 1024)).toFixed(2)} MB
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  </div>

                  <motion.button
                    onClick={handleGenerate}
                    disabled={isGenerating || !canGenerate}
                    whileHover={isGenerating || !canGenerate ? undefined : { scale: 1.01, y: -2 }}
                    whileTap={isGenerating || !canGenerate ? undefined : { scale: 0.985 }}
                    className={cn(
                      "flex min-h-16 w-full items-center justify-center gap-3 rounded-[28px] px-6 py-4 text-base font-bold transition focus-visible:focus-glow",
                      isGenerating || !canGenerate
                        ? "cursor-not-allowed bg-white/8 text-white/34"
                        : "bg-linear-to-r from-[#7C3AED] via-[#EC4899] to-[#22D3EE] text-white shadow-2xl shadow-fuchsia-500/25",
                    )}
                  >
                    {isGenerating ? (
                      <>
                        <IconLoader2 className="size-5 animate-spin" />
                        Generating thumbnail {generatedImages.length + 1} of 3...
                      </>
                    ) : !apiKey ? (
                      "Add API Key to Generate"
                    ) : !prompt.trim() ? (
                      "Enter a Prompt to Generate"
                    ) : (
                      "Generate Thumbnails"
                    )}
                  </motion.button>
                  {error && (
                    <p className="rounded-3xl bg-red-500/10 px-4 py-3 text-center text-sm text-red-200 ring-1 ring-red-400/20">
                      {error}
                    </p>
                  )}
                </div>

                <aside className="flex min-w-0 flex-col gap-5">
                  <Panel title="Prompt editor" eyebrow="Brief">
                    <textarea
                      value={prompt}
                      onChange={(e) => onPromptChange?.(e.target.value)}
                      placeholder="Describe your thumbnail... e.g., cinematic tech review, neon rim light, bold title text saying TOP 10 AI TOOLS"
                      className="min-h-44 w-full resize-none rounded-[28px] bg-black/24 p-5 text-base leading-7 text-white outline-none ring-1 ring-white/8 transition placeholder:text-white/32 focus:focus-glow"
                    />
                  </Panel>

                  <Panel title="Style template" eyebrow="Optional">
                    <div className="grid grid-cols-3 gap-3">
                      {TEMPLATE_THUMBNAILS.map((template) => (
                        <motion.button
                          key={template.id}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() =>
                            onTemplateSelect(
                              selectedTemplate === template.id ? null : template.id,
                            )
                          }
                          className={cn(
                            "relative aspect-video overflow-hidden rounded-3xl bg-white/6 ring-1 transition focus-visible:focus-glow",
                            selectedTemplate === template.id
                              ? "ring-cyan-200/80"
                              : "ring-white/10 hover:ring-white/22",
                          )}
                          aria-label={`Select ${template.name}`}
                        >
                          {!imageErrors[template.id] ? (
                            <img
                              src={template.src}
                              alt={template.name}
                              onError={() =>
                                setImageErrors((prev) => ({
                                  ...prev,
                                  [template.id]: true,
                                }))
                              }
                              className="size-full object-cover"
                            />
                          ) : (
                            <span className="flex size-full items-center justify-center px-2 text-center text-[11px] text-white/42">
                              {template.name}
                            </span>
                          )}
                          {selectedTemplate === template.id && (
                            <span className="absolute inset-0 grid place-items-center bg-black/42 backdrop-blur-[2px]">
                              <span className="grid size-8 place-items-center rounded-full bg-white text-black">
                                <IconCheck className="size-5" />
                              </span>
                            </span>
                          )}
                        </motion.button>
                      ))}
                    </div>
                    {selectedTemplate && (
                      <button
                        onClick={() => onTemplateSelect(null)}
                        className="mt-3 text-sm text-white/52 transition hover:text-white focus-visible:focus-glow"
                      >
                        Clear selection
                      </button>
                    )}
                  </Panel>

                  <Panel title="Reference images" eyebrow="Inputs">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={youtubeUrl}
                        onChange={(e) => {
                          setYoutubeUrl(e.target.value);
                          setYoutubeError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !isLoadingThumbnail) {
                            handleAddYouTubeThumbnail();
                          }
                        }}
                        placeholder="Paste YouTube URL..."
                        disabled={isLoadingThumbnail}
                        className="min-w-0 flex-1 rounded-full bg-black/24 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/8 transition placeholder:text-white/32 focus:focus-glow"
                      />
                      <button
                        onClick={handleAddYouTubeThumbnail}
                        disabled={isLoadingThumbnail || !youtubeUrl.trim()}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition focus-visible:focus-glow",
                          isLoadingThumbnail || !youtubeUrl.trim()
                            ? "cursor-not-allowed bg-white/8 text-white/34"
                            : "bg-white text-black hover:bg-cyan-100",
                        )}
                      >
                        {isLoadingThumbnail ? (
                          <IconLoader2 className="size-4 animate-spin" />
                        ) : (
                          <IconPlus className="size-4" />
                        )}
                        <span className="hidden sm:inline">Add</span>
                      </button>
                    </div>
                    {youtubeError && (
                      <p className="mt-2 text-sm text-red-200">{youtubeError}</p>
                    )}

                    <input
                      ref={referenceInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) =>
                        handleReferenceImageAdd(Array.from(e.target.files || []))
                      }
                      className="hidden"
                    />

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        onClick={() => referenceInputRef.current?.click()}
                        className="grid size-20 place-items-center rounded-3xl border border-dashed border-white/18 bg-white/[0.035] text-white/50 transition hover:border-cyan-200/50 hover:text-cyan-100 focus-visible:focus-glow"
                        title="Add reference image"
                        aria-label="Add reference image"
                      >
                        <IconPlus className="size-6" />
                      </button>
                      {referenceImages.map((file, idx) => (
                        <ReferenceImagePreview
                          key={`ref-${idx}-${file.name}`}
                          file={file}
                          index={idx}
                          onRemove={handleRemoveReference}
                        />
                      ))}
                    </div>
                    {referenceImages.length > 0 && (
                      <p className="mt-3 text-sm text-white/42">
                        {referenceImages.length} reference image
                        {referenceImages.length > 1 ? "s" : ""} added
                      </p>
                    )}
                  </Panel>
                </aside>
              </div>
            </div>
          </motion.div>

          <AnimatePresence>
            {generatedImages.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -18 }}
                className="mt-8 sm:mt-10"
              >
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.22em] text-pink-200/80">
                      Results
                    </p>
                    <h3 className="mt-2 text-2xl font-black tracking-[-0.04em] text-white sm:text-3xl">
                      Generated thumbnails
                    </h3>
                  </div>
                  <p className="text-sm text-white/48">
                    Click a card to preview. Download or remove any variation.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {generatedImages.map((image, idx) => (
                    <motion.article
                      key={image.id}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.08 }}
                      whileHover={{ y: -6, scale: 1.015 }}
                      className="group relative cursor-pointer overflow-hidden rounded-[32px] bg-white/8 p-2 shadow-2xl shadow-black/20 ring-1 ring-white/10 transition hover:shadow-cyan-500/10"
                      onClick={() => openLightbox(generatedImages, idx)}
                    >
                      <img
                        src={`data:${image.mimeType};base64,${image.data}`}
                        alt={`Generated thumbnail ${idx + 1}`}
                        className="aspect-video w-full rounded-[26px] object-cover"
                      />
                      <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3">
                        <span className="rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                          Thumbnail {idx + 1}
                        </span>
                        <div className="flex gap-2 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownload(image, idx);
                            }}
                            className="rounded-full bg-white p-2 text-black shadow-lg transition hover:bg-cyan-100 focus-visible:focus-glow"
                            title="Download"
                            aria-label={`Download thumbnail ${idx + 1}`}
                          >
                            <IconDownload className="size-5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setGeneratedImages((prev) =>
                                prev.filter((_, i) => i !== idx),
                              );
                            }}
                            className="rounded-full bg-white p-2 text-black shadow-lg transition hover:bg-pink-100 focus-visible:focus-glow"
                            title="Remove"
                            aria-label={`Remove thumbnail ${idx + 1}`}
                          >
                            <IconX className="size-5" />
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <section className="py-16 sm:py-24">
          <SectionHeading
            eyebrow="Why creators use it"
            title="Premium controls without a dashboard."
            description="The interface stays focused on the thumbnail job: describe the idea, guide the style, generate, and ship."
          />
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.08 } },
            }}
            className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {FEATURES.map((feature) => (
              <motion.article
                key={feature.title}
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: { opacity: 1, y: 0 },
                }}
                whileHover={{ y: -6 }}
                className="rounded-[32px] p-6 glass-soft"
              >
                <div className="mb-8 h-1.5 w-16 rounded-full bg-linear-to-r from-[#7C3AED] via-[#EC4899] to-[#22D3EE]" />
                <h3 className="text-xl font-bold tracking-[-0.03em] text-white">
                  {feature.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-white/56">
                  {feature.description}
                </p>
              </motion.article>
            ))}
          </motion.div>
        </section>

        <section className="pb-10 sm:pb-20">
          <SectionHeading
            eyebrow="FAQ"
            title="Answers before you generate."
            description="A short guide to the current client-side workflow and what this phase does not change."
          />
          <div className="mx-auto mt-8 max-w-3xl space-y-3">
            {FAQS.map((faq, idx) => (
              <div key={faq.question} className="overflow-hidden rounded-[28px] glass-soft">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left focus-visible:focus-glow sm:px-6"
                  aria-expanded={openFaq === idx}
                >
                  <span className="font-semibold text-white">{faq.question}</span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/8 text-white/70">
                    {openFaq === idx ? (
                      <IconX className="size-4" />
                    ) : (
                      <IconPlus className="size-4" />
                    )}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                    >
                      <p className="px-5 pb-5 text-sm leading-7 text-white/56 sm:px-6">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Lightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        onNavigate={setLightboxIndex}
      />
    </>
  );
};

function AuroraBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#171023_0%,#050505_45%,#050505_100%)]" />
      <motion.div
        animate={{ x: [0, 80, -40, 0], y: [0, -60, 30, 0], scale: [1, 1.08, 0.98, 1] }}
        transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-28 top-20 h-80 w-80 rounded-full bg-[#7C3AED]/24 blur-3xl sm:h-[34rem] sm:w-[34rem]"
      />
      <motion.div
        animate={{ x: [0, -70, 40, 0], y: [0, 50, -30, 0], scale: [1, 0.96, 1.08, 1] }}
        transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-[-10rem] top-40 h-80 w-80 rounded-full bg-[#22D3EE]/18 blur-3xl sm:h-[36rem] sm:w-[36rem]"
      />
      <motion.div
        animate={{ x: [0, 45, -55, 0], y: [0, -35, 45, 0], scale: [1, 1.1, 1, 1] }}
        transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-[-12rem] left-1/3 h-80 w-80 rounded-full bg-[#EC4899]/18 blur-3xl sm:h-[34rem] sm:w-[34rem]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(5,5,5,0)_0%,rgba(5,5,5,0.72)_70%,#050505_100%)]" />
    </div>
  );
}

function ApiKeyControl({
  apiKey,
  tempApiKey,
  setTempApiKey,
  onSave,
  onRemove,
}: {
  apiKey: string | null;
  tempApiKey: string;
  setTempApiKey: (value: string) => void;
  onSave: () => void;
  onRemove: () => void;
}) {
  if (apiKey) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-full bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100 ring-1 ring-emerald-300/18">
        <span className="flex items-center gap-2 px-2">
          <span className="size-2 rounded-full bg-emerald-300 shadow-[0_0_18px_rgba(110,231,183,0.8)]" />
          API Key Active
        </span>
        <button
          onClick={onRemove}
          className="rounded-full bg-white/8 px-3 py-1.5 text-white/70 transition hover:bg-white/14 hover:text-white focus-visible:focus-glow"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
      <input
        type="password"
        value={tempApiKey}
        onChange={(e) => setTempApiKey(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSave();
        }}
        placeholder="Gemini API key..."
        className="min-w-0 rounded-full bg-white/8 px-4 py-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-white/34 focus:focus-glow sm:w-64"
      />
      <button
        onClick={onSave}
        disabled={!tempApiKey.trim()}
        className={cn(
          "rounded-full px-5 py-3 text-sm font-semibold transition focus-visible:focus-glow",
          tempApiKey.trim()
            ? "bg-white text-black hover:bg-cyan-100"
            : "cursor-not-allowed bg-white/8 text-white/34",
        )}
      >
        Save
      </button>
      <a
        href="https://aistudio.google.com/apikey"
        target="_blank"
        rel="noopener noreferrer"
        className="self-center text-sm text-cyan-100/70 underline-offset-4 hover:text-cyan-100 hover:underline"
      >
        Get key
      </a>
    </div>
  );
}

function Panel({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[32px] p-5 glass-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/38">
        {eyebrow}
      </p>
      <h3 className="mt-2 mb-4 text-xl font-bold tracking-[-0.03em] text-white">
        {title}
      </h3>
      {children}
    </section>
  );
}

function ReferenceImagePreview({
  file,
  index,
  onRemove,
}: {
  file: File;
  index: number;
  onRemove: (index: number) => void;
}) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setSrc(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      className="group relative size-20 overflow-hidden rounded-3xl bg-white/8 ring-1 ring-white/10"
    >
      {src && (
        <img src={src} alt={`Reference ${index + 1}`} className="size-full object-cover" />
      )}
      <button
        onClick={() => onRemove(index)}
        className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white opacity-100 backdrop-blur transition hover:bg-black/80 focus-visible:focus-glow sm:opacity-0 sm:group-hover:opacity-100"
        title="Remove"
        aria-label={`Remove reference ${index + 1}`}
      >
        <IconX className="size-3.5" />
      </button>
    </motion.div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-cyan-100/70">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-white sm:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-8 text-white/56">{description}</p>
    </div>
  );
}

export function GridPattern() {
  return (
    <div className="absolute inset-0 opacity-60">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.055)_1px,transparent_1px)] bg-[size:44px_44px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.14),transparent_55%)]" />
    </div>
  );
}
