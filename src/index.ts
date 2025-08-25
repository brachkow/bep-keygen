import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';

// BIP-39 English wordlist for generating secure passphrases
const WORDLIST_URL = 'https://raw.githubusercontent.com/bitcoin/bips/refs/heads/master/bip-0039/english.txt';

let cachedWordlist: string[] | null = null;

async function downloadWordlist(): Promise<string[]> {
	if (cachedWordlist) {
		return cachedWordlist;
	}

	try {
		const response = await fetch(WORDLIST_URL);
		if (!response.ok) {
			throw new Error(`Failed to fetch wordlist: ${response.status}`);
		}

		const text = await response.text();
		const words = text
			.split('\n')
			.map((line) => line.trim())
			.filter((word) => word.length > 0);

		cachedWordlist = words;
		return words;
	} catch (error) {
		throw new Error(`Error downloading wordlist: ${error}`);
	}
}

function filterWordsByMaxLength(words: string[], maxLength?: number): string[] {
	// Default: no length limit (infinity)
	if (!maxLength) return words;
	return words.filter((word) => word.length <= maxLength);
}

function generateCode(words: string[], length: number): string {
	const selectedWords: string[] = [];

	for (let i = 0; i < length; i++) {
		const randomIndex = Math.floor(Math.random() * words.length);
		selectedWords.push(words[randomIndex]);
	}

	return selectedWords.join('-');
}

function formatCsv(codes: string[]): string {
	const header = 'code\n';
	const rows = codes.map((code) => `"${code}"`).join('\n');
	return header + rows;
}

// Zod schemas for validation
const QuerySchema = z.object({
	length: z
		.string()
		.default('3')
		.transform((val) => parseInt(val))
		.pipe(z.number().min(1))
		.openapi({
			param: {
				name: 'length',
				in: 'query',
			},
			description: 'Number of words in each code',
			example: '3',
		}),
	qty: z
		.string()
		.default('1')
		.transform((val) => parseInt(val))
		.pipe(z.number().min(1))
		.openapi({
			param: {
				name: 'qty',
				in: 'query',
			},
			description: 'Number of codes to generate',
			example: '1',
		}),
	maxWordLength: z
		.string()
		.transform((val) => parseInt(val))
		.pipe(z.number().min(1))
		.optional()
		.openapi({
			param: {
				name: 'maxWordLength',
				in: 'query',
			},
			description: 'Maximum length of words to use (optional, default: no limit)',
			example: '4',
		}),
});

const ErrorSchema = z
	.object({
		error: z.string().openapi({
			example: 'Invalid parameters',
		}),
	})
	.openapi('Error');

// Route definition
const generateCodesRoute = createRoute({
	method: 'get',
	path: '/generate',
	request: {
		query: QuerySchema,
	},
	responses: {
		200: {
			content: {
				'text/plain': {
					schema: z.string().openapi({
						example: 'abandon-ability-able',
					}),
				},
				'text/csv': {
					schema: z.string().openapi({
						example: 'code\n"abandon-ability-able"\n"absorb-abstract-absurd"',
					}),
				},
			},
			description: 'Generated code(s). Single code as plain text, multiple codes as CSV.',
		},
		400: {
			content: {
				'application/json': {
					schema: ErrorSchema,
				},
			},
			description: 'Bad request - invalid parameters',
		},
		500: {
			content: {
				'application/json': {
					schema: ErrorSchema,
				},
			},
			description: 'Internal server error',
		},
	},
});

// Create Hono app
const app = new OpenAPIHono();

// Main route handler
app.openapi(generateCodesRoute, async (c) => {
	try {
		const { length, qty, maxWordLength } = c.req.valid('query');

		// Download wordlist
		const allWords = await downloadWordlist();

		// Filter words by max length if specified
		const filteredWords = filterWordsByMaxLength(allWords, maxWordLength);

		// Validate that we have words available after filtering
		if (filteredWords.length === 0) {
			return c.json({ error: 'No words available with the specified max length constraint.' }, 400);
		}

		// Generate codes
		const codes: string[] = [];
		for (let i = 0; i < qty; i++) {
			codes.push(generateCode(filteredWords, length));
		}

		// Return response based on quantity
		if (qty === 1) {
			return c.text(codes[0]);
		} else {
			const csv = formatCsv(codes);
			c.header('Content-Type', 'text/csv');
			c.header('Content-Disposition', `attachment; filename="codes-${qty}.csv"`);
			return c.text(csv);
		}
	} catch (error) {
		return c.json({ error: `Error: ${error}` }, 500);
	}
});

// OpenAPI documentation
app.doc('/doc', {
	openapi: '3.0.0',
	info: {
		version: '1.0.0',
		title: 'Code Generator API',
		description: 'Generate secure codes using BIP-39 wordlist with customizable parameters',
	},
});

// Scalar API reference with beautiful UI
app.get(
	'/scalar',
	Scalar({
		url: '/doc',
		theme: 'default',
		pageTitle: 'Code Generator API Reference',
	})
);

export default app;
