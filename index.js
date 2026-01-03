import express from 'express';
import cors from 'cors';
import ModelClient, { isUnexpected } from "@azure-rest/ai-inference";
import { AzureKeyCredential } from "@azure/core-auth";
import axios from 'axios';

const app = express();
app.use(cors());
app.use(express.json());

// --- CONFIGURACIÓN DE LA ORQUESTA ---
const ORQUESTA = {
    M1: { id: "openai/gpt-5-mini", provider: "github", nombre: "GPT-5 Mini" },
    M2: { id: "xai/grok-3", provider: "github", nombre: "Grok 3" },
    M3: { id: "mistral-ai/Codestral-2501", provider: "github", nombre: "Mistral Code" },
    M4: { id: "DeepSeek-V3", provider: "samba", nombre: "DeepSeek V3" },
    M5: { id: "Meta-Llama-3.3-70B-Instruct", provider: "samba", nombre: "Llama 3.3 70B" },
    M6: { id: "DeepSeek-R1", provider: "samba", nombre: "DeepSeek R1" }
};

// --- LÓGICA DEL BACKEND ---
app.post('/api/chat', async (req, res) => {
    const { mensaje, gitToken, sambaKey } = req.body;
    let seleccion = "M1";
    const m = mensaje.toLowerCase();
    
    if (m.includes("código") || m.includes("script")) seleccion = "M3";
    else if (m.includes("razona") || m.includes("analiza profundamente")) seleccion = "M6";
    else if (m.includes("investiga") || m.includes("actualidad")) seleccion = "M2";
    else if (m.length > 500) seleccion = "M4";

    const config = ORQUESTA[seleccion];

    try {
        let respuesta;
        if (config.provider === "github") {
            const gitClient = ModelClient("https://models.github.ai/inference", new AzureKeyCredential(gitToken));
            const result = await gitClient.path("/chat/completions").post({
                body: { model: config.id, messages: [{ role: "user", content: mensaje }] }
            });
            respuesta = result.body.choices[0].message.content;
        } else {
            const result = await axios.post("https://api.sambanova.ai/v1/chat/completions", 
                { model: config.id, messages: [{ role: "user", content: mensaje }] },
                { headers: { "Authorization": `Bearer ${sambaKey}`, "Content-Type": "application/json" } }
            );
            respuesta = result.data.choices[0].message.content;
        }
        res.json({ respuesta, modelo: config.nombre });
    } catch (e) {
        res.status(500).json({ error: "Error en la conexión. Revisa tus llaves." });
    }
});

// --- EL FRONTEND (HTML/CSS/JS) ---
app.get('/', (req, res) => {
    res.send(`
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>BATUTO-ART AI Orchestra</title>
    <style>
        body { font-family: 'Segoe UI', sans-serif; background: #121212; color: #e0e0e0; display: flex; flex-direction: column; align-items: center; margin: 0; padding: 20px; }
        .tag { color: gold; font-family: 'Courier New', monospace; font-weight: bold; position: fixed; top: 10px; left: 10px; font-size: 14px; }
        .config-panel { background: #1e1e1e; padding: 20px; border-radius: 15px; border: 1px solid #333; margin-bottom: 20px; transition: 0.5s; width: 100%; max-width: 500px; }
        .hidden { display: none; }
        input { background: #2a2a2a; border: 1px solid #444; color: gold; padding: 12px; border-radius: 8px; margin: 5px 0; width: 95%; }
        button { background: gold; color: black; border: none; padding: 12px; border-radius: 8px; cursor: pointer; font-weight: bold; width: 100%; margin-top: 10px; }
        #chat-box { width: 100%; max-width: 700px; height: 500px; background: #181818; border-radius: 12px; overflow-y: auto; padding: 20px; border: 1px solid #333; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
        .msg-ia { background: #252525; padding: 15px; border-radius: 12px; border-left: 4px solid gold; margin-bottom: 20px; position: relative; }
        .btn-copy { position: absolute; top: 10px; right: 10px; background: #333; color: gold; border: 1px solid #444; padding: 4px 8px; border-radius: 4px; font-size: 10px; cursor: pointer; }
        .model-name { color: gold; font-size: 12px; font-weight: bold; margin-bottom: 8px; display: block; }
    </style>
</head>
<body>
    <div class="tag">BATUTO-ART</div>
    <h2>🎻 Orquesta de Modelos Híbrida</h2>

    <div id="config" class="config-panel">
        <input type="password" id="gitToken" placeholder="GitHub Token">
        <input type="password" id="sambaKey" placeholder="SambaNova API Key">
        <button onclick="guardarKeys()">ACTIVAR ORQUESTA</button>
    </div>

    <div id="chat-box"></div>
    <div style="width: 100%; max-width: 700px; display: flex; margin-top: 15px;">
        <input type="text" id="userInput" placeholder="Escribe tu mensaje..." style="flex-grow: 1;">
        <button onclick="enviarMensaje()" style="width: 100px; margin: 5px;">Enviar</button>
    </div>

    <script>
        window.onload = () => {
            if(localStorage.getItem('git_token')) document.getElementById('config').classList.add('hidden');
        };

        function guardarKeys() {
            localStorage.setItem('git_token', document.getElementById('gitToken').value);
            localStorage.setItem('samba_key', document.getElementById('sambaKey').value);
            document.getElementById('config').classList.add('hidden');
        }

        async function enviarMensaje() {
            const prompt = document.getElementById('userInput').value;
            if(!prompt) return;
            const chatBox = document.getElementById('chat-box');
            chatBox.innerHTML += '<div style="margin: 10px 0; color: #888;"><b>Tú:</b> ' + prompt + '</div>';
            document.getElementById('userInput').value = "";

            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    mensaje: prompt, 
                    gitToken: localStorage.getItem('git_token'),
                    sambaKey: localStorage.getItem('samba_key')
                })
            });
            const data = await response.json();
            const id = 'id' + Date.now();
            chatBox.innerHTML += \`
                <div class="msg-ia">
                    <span class="model-name">\${data.modelo}</span>
                    <button class="btn-copy" onclick="copiar('\${id}', this)">Copiar</button>
                    <div id="\${id}">\${data.respuesta}</div>
                </div>\`;
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        function copiar(id, btn) {
            navigator.clipboard.writeText(document.getElementById(id).innerText);
            btn.innerText = "¡Listo!";
            setTimeout(() => btn.innerText = "Copiar", 2000);
        }
    </script>
</body>
</html>
    `);
});

app.listen(3000, () => {
    console.log("✅ Servidor listo en http://localhost:3000");
    console.log("🚀 ¡Dale con todo, mi rey!");
});
