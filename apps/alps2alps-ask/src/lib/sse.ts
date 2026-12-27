import type { ApiProgressEvent, ChatApiResponse } from "../types";

export async function readChatSse(
	response: Response,
	onStatus: (event: ApiProgressEvent) => void,
): Promise<ChatApiResponse> {
	if (!response.body) {
		throw new Error("SSE body missing");
	}
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let result: ChatApiResponse | null = null;
	let streamError: string | null = null;

	const consumeBlock = (block: string) => {
		const lines = block.split("\n");
		let eventName = "message";
		const dataLines: string[] = [];
		for (const line of lines) {
			if (line.startsWith("event:")) eventName = line.slice(6).trim();
			else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
		}
		if (dataLines.length === 0) return;
		const payload = JSON.parse(dataLines.join("\n")) as
			| ApiProgressEvent
			| ChatApiResponse
			| { error?: string };
		if (eventName === "status") {
			onStatus(payload as ApiProgressEvent);
		} else if (eventName === "result") {
			result = payload as ChatApiResponse;
		} else if (eventName === "error") {
			streamError =
				(payload as { error?: string }).error || "Error en streaming";
		}
	};

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const parts = buffer.split("\n\n");
		buffer = parts.pop() ?? "";
		for (const part of parts) {
			if (part.trim()) consumeBlock(part);
		}
	}
	if (buffer.trim()) consumeBlock(buffer);
	if (streamError) throw new Error(streamError);
	if (!result) throw new Error("La consulta en streaming no devolvió resultado");
	return result;
}
