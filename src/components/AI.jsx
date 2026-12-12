import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import './CSS/AI.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL;

export default function AIAssistant({ taskList, username }) {
	//const [history, setHistory] = useState([]);
	const [formData, setFormData] = useState('');
	const [currentPromptList, setCurrentPromptList] = useState([]);
	const [response, setResponse] = useState('');
	const [responseList, setResponseList] = useState([]);
	const [msg, setMsg] = useState('');
	const scrollRef = useRef(null);
	//const [formattedTaskData, setFormattedTaskData] = useState('');
	const hasMounted = useRef(false);
	const [isOpen, setIsOpen] = useState(false);

	const [messages, setMessages] = useState([]);
	const [isLoading, setIsLoading] = useState(false);
	const requestInFlightRef = useRef(false);
	const HISTORY_LIMIT = 20; // 20 turns = 40 messages

	let prompt = '';

	//setMessages(prev => [...prev, {role: 'user', content: text}].slice(-HISTORY_LIMIT));
	//setMessages(prev => [...prev, { role: 'assistant', content: data.response }].slice(-HISTORY_LIMIT));

	// format the array of tasks for the AI to understand more efficiently
	const formatTaskData = taskList =>
		(taskList ?? [])
			.map((task, index) => `Task ${index + 1}: ${task.task_name}; ${task.task_desc}; status: ${task.status}`)
			.join('\n');

	// initial greeting
	useEffect(() => {
		if (hasMounted.current) return;
		hasMounted.current = true;

		// prompt the AI with 'Hello' to spin up the AI and also to add a message in the chat
		prompt = `I am ${username}, Hello, please introduce yourself.`;
		setCurrentPromptList(prev => [...prev, prompt]);
		getResponse(prompt);
	}, []);

	// scroll to bottom of ai chat log when new response
	useEffect(() => {
		const scroll = scrollRef.current;
		if (!scroll) return;
		scroll.scrollTo({ top: scroll.scrollHeight - scroll.clientHeight, behavior: 'smooth' });
	}, [responseList]);

	const onChange = e => {
		const { value } = e.target;
		setFormData(value);
	};

	// getting the users prompt
	const getPrompt = (text, taskList, username) => {
		const recentHistory = messages
			.slice(-HISTORY_LIMIT)
			.map(message => `${message.role}: ${message.content}`)
			.join('\n');

		setCurrentPromptList(prev => [...prev, text]);

		return `
You are Questify's task assistant.
Format replies in Markdown: use bullet lists for lists of tasks with a new line between different tasks, bold for task names, and short paragraphs, use Markdown to make your response easier for the user to read, you may add lines of - to separate subjects or context.

User: ${username}

Current tasks:
${formatTaskData(taskList)}

Conversation history:
${recentHistory}

Respond to the user's newest request:
${text}
`.trim();
	};

	// getting response
	const getResponse = async prompt => {
		if (requestInFlightRef.current) return null;

		requestInFlightRef.current = true;
		setIsLoading(true);
		console.info('User prompt:', prompt);
		setMsg('Thinking...');

		try {
			const resp = await fetch(`${API_BASE}/generate`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					model: 'questy:latest',
					prompt,
				}),
			});

			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			const data = await resp.json();

			console.info(`AI response: ${data.response}`);
			setMsg('');
			addResponseToList(data.response);

			return data;
		} catch (error) {
			setMsg(error.message);
			return null;
		} finally {
			requestInFlightRef.current = false;
			setIsLoading(false);
		}
	};

	const addResponseToList = item => {
		setResponseList(prev => [...prev, item]);
		console.log('responseList:', responseList);
	};

	const ResponseListComponent = () => {
		if (!responseList.length) return null;
		return (
			<div className='ai-response'>
				<ul className='response-list'>
					{responseList.map((item, index) => (
						<li key={`response-${index}`}>
							<div>
								<p
									className='userPrompt'
									style={index === 0 ? { display: 'none' } : {}}
								>
									{currentPromptList[index]}
								</p>
								<div className='response-container'>
									<ReactMarkdown>{item}</ReactMarkdown>
								</div>
							</div>
						</li>
					))}
				</ul>
			</div>
		);
	};

	const handleKeyDown = e => {
		if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
			e.preventDefault();
			handleOnSubmit(e);
		}
	};

	const handleOnSubmit = async e => {
		e.preventDefault();

		const text = formData.trim();
		if (!text || requestInFlightRef.current) return;

		setFormData('');
		setMessages(previous => [...previous, { role: 'user', content: text }].slice(-HISTORY_LIMIT));

		try {
			const prompt = getPrompt(text, taskList, username);
			const data = await getResponse(prompt);

			if (data) {
				setMessages(previous => [...previous, { role: 'assistant', content: data.response }].slice(-HISTORY_LIMIT));
			}
		} catch (error) {
			setMsg(error.message);
		}
	};

	const toggleAiModalWindow = () => {
		setIsOpen(prev => !prev);
	};

	return (
		<div className={isOpen ? 'ai-modal-window ai-modal-open' : 'ai-modal-window ai-modal-closed'}>
			<button
				className='ai-modal-btn'
				onClick={toggleAiModalWindow}
				aria-label={isOpen ? 'Close AI assistant' : 'Open AI assistant'}
				aria-expanded={isOpen}
			>
				{isOpen ?
					<span aria-hidden='true'>▶</span>
				:	<span aria-hidden='true'>💬</span>}
			</button>

			<div className='assistant-container'>
				<h2>AI assistant</h2>
				<div
					className='ai-scroll-area'
					ref={scrollRef}
				>
					<div className='response-area'>
						<ResponseListComponent />
						{msg && <p className='ai-message'>{msg}</p>}
					</div>
				</div>

				<div>
					<div className='ai-input'>
						<form
							className='prompt-form'
							action='#'
							method='POST'
							onSubmit={handleOnSubmit}
						>
							<label htmlFor='prompt'></label>
							<textarea
								className='prompt-field'
								name='prompt'
								id='prompt'
								value={formData}
								onChange={onChange}
								onKeyDown={handleKeyDown}
								disabled={isLoading}
								placeholder={isLoading ? 'Questy is thinking...' : 'Ask something...'}
							></textarea>
							<div className='prompt-btn'>
								<button
									className='prompt-btn'
									type='submit'
									disabled={isLoading}
								>
									{isLoading ? '...' : 'Send'}
								</button>
							</div>
						</form>
					</div>
				</div>
			</div>
		</div>
	);
}
