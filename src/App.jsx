import FlappyRocket from './components/FlappyRocket'

export default function App() {
    return (
        <div style={{
            minHeight: '100vh',
            background: '#000010',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
        }}>
            <FlappyRocket />
        </div>
    )
}