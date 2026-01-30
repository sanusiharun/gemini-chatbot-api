import express, { text } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

const genai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
}); 

const GEMINI_MODEL = 'gemini-2.5-flash';

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;
    try {
        if(!Array.isArray(conversation)) {
            return res.status(400).json({ error: 'Conversation must be an array of messages.' });
        }

        const contents = conversation.map(msg => ({ 
            role: msg.role, 
            parts: [{ text: msg.content }] 
        }));
        
        const response = await genai.models.generateContent({
            model: 'gemini-2.5-flash-lite',
            contents,
            config: {
                temperature: 0.9,
                systemInstruction: "Jawab saya menggunakan bahasa Indonesia yang santai dan informatif.",
            },  
        });

        res.json({ result: response.text }); 

    } catch (error) {
        console.error('Error generating response:', error);
        res.status(500).json({ error: error.message || 'Failed to generate response' });
    }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
    });


