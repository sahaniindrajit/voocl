package openai

import (
	"bytes"
	"context"
	"fmt"
	"mime/multipart"
	"net/http"
	"strings"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/provider"
)

const (
	transcribeTimeout = 30 * time.Second
	// maxKeywords keeps the request small. Long lists also make the model
	// hear words that weren't said.
	maxKeywords = 200
)

// Transcribe turns a recording into text.
func (c *Client) Transcribe(ctx context.Context, clip audio.Clip, opts provider.TranscribeOptions) (provider.Transcript, error) {
	body, contentType, err := c.transcribeForm(clip, opts)
	if err != nil {
		return provider.Transcript{}, fmt.Errorf("build transcription request: %w", err)
	}
	var out struct {
		Text string `json:"text"`
	}
	// Long recordings take longer to upload: 5 minutes of audio adds 30 s.
	timeout := transcribeTimeout + clip.Duration()/10
	err = c.http.Do(ctx, timeout, func(ctx context.Context) (*http.Request, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.opts.BaseURL+"/audio/transcriptions", bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", contentType)
		c.authorize(req)
		return req, nil
	}, &out)
	if err != nil {
		return provider.Transcript{}, err
	}
	return provider.Transcript{Text: out.Text, Model: c.opts.TranscribeModel}, nil
}

// transcribeForm builds the multipart body.
func (c *Client) transcribeForm(clip audio.Clip, opts provider.TranscribeOptions) (body []byte, contentType string, err error) {
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	fields := [][2]string{{"model", c.opts.TranscribeModel}, {"response_format", "json"}}
	words := keywords(opts.Dictionary)
	if strings.HasPrefix(c.opts.TranscribeModel, "gpt-transcribe") {
		fields = append(fields, [2]string{"languages[]", "en"})
		for _, k := range words {
			fields = append(fields, [2]string{"keywords[]", k})
		}
	} else {
		// Older models take one language and vocabulary hints as a prompt.
		fields = append(fields, [2]string{"language", "en"})
		if len(words) > 0 {
			fields = append(fields, [2]string{"prompt", "Vocabulary: " + strings.Join(words, ", ") + "."})
		}
	}
	for _, f := range fields {
		if err := w.WriteField(f[0], f[1]); err != nil {
			return nil, "", err
		}
	}
	file, err := w.CreateFormFile("file", "dictation.wav")
	if err != nil {
		return nil, "", err
	}
	if _, err := file.Write(clip.WAV()); err != nil {
		return nil, "", err
	}
	if err := w.Close(); err != nil {
		return nil, "", err
	}
	return buf.Bytes(), w.FormDataContentType(), nil
}

// keywords prepares dictionary words for the API, which rejects the whole
// request if one contains a line break or angle bracket.
func keywords(dictionary []string) []string {
	clean := strings.NewReplacer("<", " ", ">", " ")
	out := make([]string, 0, min(len(dictionary), maxKeywords))
	for _, word := range dictionary {
		word = strings.Join(strings.Fields(clean.Replace(word)), " ")
		if word == "" {
			continue
		}
		out = append(out, word)
		if len(out) == maxKeywords {
			break
		}
	}
	return out
}
