import React, { useState } from "react";
import { HomePage } from "./components/HomePage";

function App(): React.JSX.Element {
  const [prompt, setPrompt] = useState("");
  const [referenceImages, setReferenceImages] = useState<File[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050505] text-white">
      <HomePage
        prompt={prompt}
        referenceImages={referenceImages}
        selectedTemplate={selectedTemplate}
        onPromptChange={setPrompt}
        onReferenceImagesChange={setReferenceImages}
        onTemplateSelect={setSelectedTemplate}
      />
    </main>
  );
}

export default App;
