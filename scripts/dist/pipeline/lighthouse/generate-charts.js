import { generateCharts } from '../charts';
generateCharts().catch(error => {
    console.error('Chart generation failed:', error);
    process.exit(1);
});
