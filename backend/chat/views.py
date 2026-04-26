from django.http import JsonResponse
import json
from django.views.decorators.csrf import csrf_exempt

@csrf_exempt
def chat_response(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            user_text = data.get('message', '').strip().lower()

            if not user_text:
                return JsonResponse({
                    'reply': "Please say something 😊",
                    'animation': 'idle'
                })

            # 🎯 Smart keyword-based logic
            if any(word in user_text for word in ["hello", "hi", "hey"]):
                reply = "Hey! Nice to meet you 👋"
                animation = "talking"

            elif any(word in user_text for word in ["how are you", "how r u"]):
                reply = "I'm doing great! Ready to help you 🚀"
                animation = "talking"

            elif any(word in user_text for word in ["explain", "what", "why", "how"]):
                reply = "Great question! Let me explain that clearly for you."
                animation = "talking"

            elif any(word in user_text for word in ["thanks", "thank you"]):
                reply = "You're welcome! 😊"
                animation = "idle"

            elif any(word in user_text for word in ["bye", "goodbye"]):
                reply = "Goodbye! See you soon 👋"
                animation = "idle"

            else:
                reply = "Hmm... interesting! Can you tell me more?"
                animation = "talking"

            return JsonResponse({
                'reply': reply,
                'animation': animation
            })

        except json.JSONDecodeError:
            return JsonResponse({'error': 'Invalid JSON format'}, status=400)

        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)

    return JsonResponse({'message': 'Only POST allowed'}, status=405)