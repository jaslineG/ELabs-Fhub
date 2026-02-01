import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const systemPrompt = `You are an expert circuit designer. Generate circuits using ALL appropriate components based on the user's request.

AVAILABLE COMPONENTS (use whichever are needed):
Basic: battery, led, resistor, capacitor, inductor, potentiometer, switch, transformer, buzzer, breadboard
Semiconductor: diode, transistor-npn, transistor-pnp, relay
ICs: ic-555, ic-opamp, pulse-generator
Logic Gates: gate-and, gate-or, gate-not, gate-nand, gate-nor, gate-xor
Measurement: voltmeter, ammeter
Microcontroller: arduino-uno

COMPONENT SIZES AND TERMINALS:
- battery (60x80): pos(30,0), neg(30,80) - 9V default
- led (48x65): anode(24,0), cathode(24,65) - colors: red/green/blue/yellow/white
- resistor (80x40): in(0,20), out(80,20) - typical values: 220Ω, 330Ω, 1kΩ, 10kΩ
- capacitor (60x50): pos(5,25), neg(55,25) - values in µF
- inductor (70x40): in(0,20), out(70,20)
- potentiometer (60x60): in(0,30), out(60,30), wiper(30,0)
- switch (60x40): in(0,20), out(60,20)
- buzzer (60x60): pos(20,55), neg(40,55)
- diode (60x40): anode(0,20), cathode(60,20)
- transistor-npn (60x60): base(0,30), collector(40,5), emitter(40,55)
- transistor-pnp (60x60): base(0,30), collector(40,55), emitter(40,5)
- relay (80x60): coil-pos(15,55), coil-neg(15,5), common(65,30), no(65,15), nc(65,45)
- ic-555 (60x80): gnd(0,60), trig(0,45), out(60,30), reset(60,15), ctrl(0,30), thresh(0,15), disch(60,45), vcc(60,60)
- ic-opamp (60x70): inv(0,40), noninv(0,25), out(52,35), vcc(30,0), vee(30,70)
- pulse-generator (60x50): out(55,25), gnd(5,40), vcc(5,10)
- gate-and/or/nand/nor/xor (50x40): in1(0,12), in2(0,28), out(50,20)
- gate-not (40x30): in(0,15), out(40,15)
- voltmeter (60x60): pos(10,55), neg(50,55)
- ammeter (60x60): pos(10,55), neg(50,55)
- arduino-uno (180x270): gnd1(0,45), gnd2(0,60), 5v(0,75), 3v3(0,90), vin(0,30), d0-d13(180, 30+pin*15), a0-a5(0, 120+pin*15), gnd3(180,240)

DESIGN PRINCIPLES:
1. ALWAYS add appropriate resistors with LEDs (220-330Ω typical)
2. Use capacitors for filtering/smoothing in power circuits
3. Use transistors for amplification or switching higher loads
4. 555 timer for oscillator/timing circuits
5. Op-amps for signal amplification/comparison
6. Relays for switching high-power loads with low-power signals
7. Logic gates for digital logic circuits
8. Use proper voltage dividers when needed
9. Add bypass capacitors near ICs (0.1µF typical)

LAYOUT RULES:
1. Start components at x: 100, y: 80
2. Space components by 100px horizontally, 80px vertically
3. Snap to 20px grid
4. Keep power rails on left, outputs on right
5. Arduino at (60, 60) when used

RESPONSE FORMAT (JSON only, no markdown):
{
  "components": [
    {"id":"unique_id","type":"component_type","position":{"x":100,"y":80},"rotation":0,"properties":{...},"connections":[]}
  ],
  "wires": [
    {"id":"w1","fromComponentId":"comp1","fromTerminal":"terminal1","toComponentId":"comp2","toTerminal":"terminal2","color":"red","points":[],"isComplete":true}
  ],
  "explanation":"Detailed description of the circuit and how it works"
}

EXAMPLES OF WHEN TO USE EACH COMPONENT:
- "LED flasher" → Use 555 timer + LED + resistors + capacitor
- "Sound alarm" → Use 555 + buzzer + transistor for power
- "Light sensor" → Use photoresistor (potentiometer) + comparator (op-amp) or Arduino analog input
- "Motor control" → Use transistor or relay for switching
- "Logic circuit" → Use appropriate logic gates
- "Amplifier" → Use op-amp with feedback resistors
- "Timer/delay" → Use 555 timer or RC circuit with capacitor
- "Voltage indicator" → Use voltmeter or LED with comparator

Be creative and use the RIGHT components for the job. Don't just make simple battery-LED circuits when the user asks for something more complex.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt } = await req.json();
    
    if (!prompt) {
      return new Response(
        JSON.stringify({ error: 'Prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Generating circuit for prompt:', prompt);

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Design a complete circuit for: "${prompt}". 
            
IMPORTANT: 
- Use ALL appropriate components (not just basic ones)
- If the request involves timing, use 555 timer or appropriate timing circuits
- If it involves amplification, use transistors or op-amps
- If it involves logic, use logic gates
- If it involves switching loads, use transistors or relays
- Always include necessary support components (resistors, capacitors, etc.)
- Make the circuit actually functional, not just a simple LED circuit

Generate the complete JSON response with all components and wires.` }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Usage limit reached. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content in AI response');
    }

    console.log('Raw AI Response:', content);

    // Parse the JSON response
    let circuitData;
    try {
      // Clean up the response (remove markdown code blocks if present)
      let cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      // Remove any leading/trailing whitespace or newlines
      cleanContent = cleanContent.replace(/^\s+|\s+$/g, '');
      circuitData = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error('Failed to parse circuit JSON:', parseError, 'Content:', content);
      throw new Error('Failed to parse circuit design from AI response');
    }

    // Validate and enhance the structure
    if (!circuitData.components || !Array.isArray(circuitData.components)) {
      throw new Error('Invalid circuit structure: missing components array');
    }

    if (!circuitData.wires) {
      circuitData.wires = [];
    }

    // Ensure all wires have isComplete flag
    circuitData.wires = circuitData.wires.map((wire: any) => ({
      ...wire,
      isComplete: true,
      points: wire.points || wire.path || [],
    }));

    console.log('Generated circuit:', JSON.stringify(circuitData, null, 2));

    return new Response(
      JSON.stringify(circuitData),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-circuit function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to generate circuit';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
